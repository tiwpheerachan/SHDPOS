"use client";
// คนในหน้าการเรียนรู้: รูปโปรไฟล์ (Face) + ค้นหาคน (PersonSearch) — ใช้ร่วมหน้ากลุ่ม/สมาชิก และหน้าผู้ประเมิน
import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

export type Found = { key: string; name: string; email: string | null; avatar: string | null; title: string | null; dept: string | null; branch: string; role: string; in_app: boolean };

/** รูปโปรไฟล์ (ไม่มีรูป = ตัวอักษรแรกของชื่อ) */
export function Face({ src, name, size = 34 }: { src?: string | null; name: string; size?: number }) {
  const [bad, setBad] = useState<string | null>(null);
  const init = (name.replace(/^(คุณ|นาย|นาง|น\.ส\.)\s*/, "").trim()[0] ?? "?").toUpperCase();
  // eslint-disable-next-line @next/next/no-img-element
  return src && bad !== src ? <img src={src} alt="" onError={() => setBad(src)} style={{ width: size, height: size }} className="rounded-full object-cover ring-1 ring-line shrink-0" />
    : <span style={{ width: size, height: size }} className="rounded-full bg-brand/10 text-brand grid place-items-center text-[13px] font-semibold shrink-0">{init}</span>;
}

/** ค้นหาคนด้วยชื่อ/อีเมล/ตำแหน่ง/สาขา — คนในระบบ + ระบบกลาง (SSO/Lark) พร้อมรูปและตำแหน่ง (แบบเดียวกับ "เพิ่มผู้ใช้") */
export function PersonSearch({ actions, exclude, roleL, autoFocus }: { actions: (p: Found) => React.ReactNode; exclude?: Set<string>; roleL: (r: string) => string; autoFocus?: boolean }) {
  const { L } = useI18n();
  const [q, setQ] = useState(""), [res, setRes] = useState<Found[]>([]), [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = q.trim(); if (t.length < 2) { setRes([]); return; }
    setBusy(true);
    const h = setTimeout(() => { void fetch(`/api/guide?kind=people_search&q=${encodeURIComponent(t)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setRes(j.items ?? [])).catch(() => setRes([])).finally(() => setBusy(false)); }, 300);
    return () => clearTimeout(h);
  }, [q]);
  const list = res.filter((p) => !exclude?.has(p.key));
  return (
    <div className="rounded-xl border border-line" data-guide="learn-person-search">
      <div className="p-2 border-b border-line flex items-center gap-2"><Search size={14} className="text-muted" />
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อ อีเมล ตำแหน่ง หรือสาขา เช่น Tiw", "Type a name, email, job title or branch, e.g. Tiw", "输入姓名、邮箱、职位或门店，如 Tiw")} className="flex-1 bg-transparent text-[13px] outline-none" />
        {busy ? <Loader2 size={13} className="animate-spin text-muted" /> : null}</div>
      <div className="max-h-72 overflow-y-auto">
        {q.trim().length < 2 ? <p className="p-3 text-[12px] text-muted">{L("พิมพ์อย่างน้อย 2 ตัวอักษร — ค้นทั้งคนในระบบและระบบกลาง (SSO/Lark)", "Type at least 2 characters — searches this app and the central directory", "至少输入 2 个字符 — 同时搜索本系统与中央目录")}</p> : null}
        {list.map((p) => (
          <div key={p.key} className="flex items-center gap-2.5 px-3 py-2 hover:bg-surface2 border-b border-line/50 last:border-0">
            <Face src={p.avatar} name={p.name} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium truncate">{p.name}{!p.in_app ? <span className="ml-1.5 text-[10.5px] px-1.5 rounded-full bg-surface2 text-muted font-normal">{L("ยังไม่มีบัญชีในแอป", "not in app yet", "尚无账号")}</span> : null}</p>
              <p className="text-[11.5px] text-muted truncate">{[p.title, p.dept, p.branch, p.role ? roleL(p.role) : ""].filter(Boolean).join(" · ") || "—"}</p>
              {p.email ? <p className="text-[11px] text-muted truncate">{p.email}</p> : null}
            </div>
            <span className="flex gap-1 shrink-0">{actions(p)}</span>
          </div>))}
        {!busy && q.trim().length >= 2 && !list.length ? <p className="p-4 text-center text-[12.5px] text-muted">{L("ไม่พบ (หรือเพิ่มไปแล้ว)", "No match (or already added)", "未找到（或已添加）")}</p> : null}
      </div>
    </div>);
}
