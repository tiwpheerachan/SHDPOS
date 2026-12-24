"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ArrowUpRight } from "lucide-react";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { useL } from "@/lib/i18n/provider";
import { pollWhileVisible } from "@/lib/poll";
export function WorkNotifications({ admin = false }: { admin?: boolean }) {
  const L = useL();
  const router = useRouter(),
    [open, setOpen] = useState(false),
    [data, setData] = useState<any>({ items: [], unread: 0 }),
    [error, setError] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);
  async function load() {
    try {
      const r = await fetch("/api/work/notifications", {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        }),
        j = await r.json();
      if (!r.ok) throw Error(j.error);
      setData(j);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : L("อ่านแจ้งเตือนไม่สำเร็จ", "Failed to load notifications", "读取通知失败"));
    }
  }
  useEffect(() => {
    void load();
    const stopPoll = pollWhileVisible(load, 20000);
    const refresh = () => void load();
    window.addEventListener("shd:work-changed", refresh);
    return () => {
      stopPoll();
      window.removeEventListener("shd:work-changed", refresh);
    };
  }, []);
  async function read(id?: string) {
    const r = await fetch("/api/work/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : {}),
    });
    if (!r.ok) throw Error(L("บันทึกการอ่านไม่สำเร็จ", "Failed to mark as read", "标记已读失败"));
    await load();
  }
  return (
    <>
      <button
        ref={btnRef}
        data-guide="notif-bell"
        aria-label={L("การแจ้งเตือนงาน", "Task notifications", "任务通知")}
        title={error ? L("แจ้งเตือนงาน: เชื่อมต่อไม่สำเร็จ", "Task notifications: connection failed", "任务通知：连接失败") : L("การแจ้งเตือนงาน", "Task notifications", "任务通知")}
        onClick={() => {
          setOpen((v) => !v);
          void load();
        }}
        className="relative h-9 w-9 grid place-items-center rounded-xl text-muted hover:bg-surface2"
      >
        <Bell size={17} />
        {data.unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 bg-brand text-brandInk text-[9px] min-w-4 h-4 px-1 rounded-full grid place-items-center">
            {data.unread > 99 ? "99+" : data.unread}
          </span>
        ) : error ? (
          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-warn" />
        ) : null}
      </button>
      <AnchoredPopover guide="notif-panel" open={open} anchor={btnRef} onClose={() => setOpen(false)} label={L("การแจ้งเตือนงาน", "Task notifications", "任务通知")}>
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line">
          <span className="text-sm font-semibold inline-flex items-center gap-1.5"><Bell size={14} className="text-brand" />{L("การแจ้งเตือนงาน", "Task notifications", "任务通知")}</span>
          {data.unread > 0 ? (
            <button type="button" onClick={() => void read().catch((e) => setError(e.message))} className="text-[11px] text-brand font-medium inline-flex items-center gap-1 hover:underline">
              <CheckCheck size={12} />{L("อ่านทั้งหมด", "Mark all read", "全部已读")}
            </button>
          ) : null}
        </div>
        {error ? <p role="alert" className="text-xs text-danger px-4 pt-2">{error}</p> : null}
        <div className="flex-1 overflow-auto divide-y divide-line/60">
          {data.items.length ? (
            data.items.map((n: any) => (
              <button
                key={n.id}
                className="w-full text-left px-4 py-2.5 flex items-start gap-2.5 hover:bg-surface2 transition-colors"
                onClick={() => {
                  void read(n.id).catch(() => {});
                  setOpen(false);
                  router.push(`${admin ? "/admin" : "/pos"}${n.href ?? (n.task_id ? `/work?task=${n.task_id}` : "/work")}`);
                }}
              >
                <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.read_at ? "bg-line" : "bg-brand"}`} />
                <span className="flex-1 min-w-0">
                  <span className={`text-[13px] leading-tight block break-words ${n.read_at ? "text-muted" : "font-medium"}`}>{n.title}</span>
                  <span className="text-[10.5px] text-muted">{new Date(n.created_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</span>
                </span>
                <ArrowUpRight size={13} className="text-muted mt-0.5" />
              </button>
            ))
          ) : (
            <div className="px-4 py-10 text-center"><Bell size={24} className="mx-auto text-muted/30 mb-2" /><p className="text-sm text-muted">{L("ยังไม่มีการแจ้งเตือนงาน", "No task notifications yet", "暂无任务通知")}</p></div>
          )}
        </div>
        <button type="button" onClick={() => { setOpen(false); router.push(admin ? "/admin/work" : "/pos/work"); }} className="block w-full text-center text-xs text-brand font-medium py-2.5 border-t border-line hover:bg-surface2">
          {L("ไปที่งานของฉัน", "Go to My work", "前往我的工作")}
        </button>
      </AnchoredPopover>
    </>
  );
}
