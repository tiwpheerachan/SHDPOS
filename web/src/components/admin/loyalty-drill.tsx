"use client";
import { tr } from "@/lib/i18n/tr";
// ที่มาของตัวเลขแต้ม (ให้/ใช้/หมดอายุ) — แยกแบรนด์ · สาขา · วัน + รายการล่าสุด (จาก loyalty_ledger)
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2, Layers, ExternalLink } from "lucide-react";

type G = { k: string; pts: number; n: number };
type D = { total: number; count: number; byBrand: G[]; byBranch: G[]; byDay: G[]; recent: { at: string; pts: number; order_no: string | null; branch: string; brand: string; note: string | null }[] };
const nf = (n: number) => n.toLocaleString("th-TH");

export function LoyaltyDrill({ kind, title, brand, onClose }: { kind: "earn" | "redeem" | "expire"; title: string; brand: string | null; onClose: () => void }) {
  const [d, setD] = useState<D | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    void fetch(`/api/admin/loyalty?breakdown=${kind}&days=30${brand ? `&brand=${brand}` : ""}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setErr(j.error ?? tr("โหลดไม่สำเร็จ", "Failed to load", "加载失败")); }).catch(() => setErr(tr("โหลดไม่สำเร็จ", "Failed to load", "加载失败")));
  }, [kind, brand]);
  const List = ({ title: t, rows }: { title: string; rows: G[] }) => {
    const mx = Math.max(1, ...rows.map((r) => r.pts));
    return (
      <div className="rounded-2xl bg-surface border border-line p-4">
        <p className="text-xs font-semibold mb-2">{t}</p>
        <ul className="space-y-1.5">{rows.slice(0, 12).map((r) => (
          <li key={r.k} className="text-xs"><span className="flex justify-between"><span className="truncate pr-2">{r.k}</span><span className="tnum"><b>{nf(r.pts)}</b> <span className="text-muted">· {nf(r.n)} {tr("รายการ", "entries", "笔")} · {d?.total ? ((r.pts / d.total) * 100).toFixed(0) : 0}%</span></span></span>
            <span className="block h-1.5 mt-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full bg-amber-500/70" style={{ width: `${(r.pts / mx) * 100}%` }} /></span></li>
        ))}{!rows.length ? <li className="text-xs text-muted">—</li> : null}</ul>
      </div>
    );
  };
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[620px] h-full bg-bg border-l border-line shadow-pop flex flex-col">
        <div className="px-5 py-4 bg-surface border-b border-line flex items-start gap-2">
          <div className="flex-1"><p className="text-[11px] text-muted flex items-center gap-1"><Layers size={11} />{tr("ที่มาของตัวเลข · 30 วันล่าสุด", "Where the numbers come from · last 30 days", "数字来源 · 最近 30 天")}</p><p className="text-base font-semibold">{title}</p>
            {d ? <p className="text-2xl font-semibold tnum mt-1">{nf(d.total)} <span className="text-xs text-muted font-normal">{tr("แต้ม", "pts", "积分")} · {nf(d.count)} {tr("รายการ", "entries", "笔")}</span></p> : null}</div>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-3">
          {!d ? <div className="py-16 grid place-items-center text-muted">{err ? <span className="text-danger text-sm">{err}</span> : <Loader2 className="animate-spin" />}</div> : (<>
            {d.byDay.length > 1 ? <div className="rounded-2xl bg-surface border border-line p-4"><p className="text-xs font-semibold mb-2">{tr("รายวัน", "Daily", "每日")}</p>
              <div className="flex items-end gap-[2px] h-16">{(() => { const mx = Math.max(1, ...d.byDay.map((x) => x.pts)); return d.byDay.map((x) => <div key={x.k} title={`${x.k}: ${nf(x.pts)}`} className="flex-1 rounded-t bg-amber-500/70" style={{ height: `${Math.max(3, (x.pts / mx) * 100)}%` }} />); })()}</div></div> : null}
            <div className="grid sm:grid-cols-2 gap-3"><List title={tr("แยกตามแบรนด์", "By brand", "按品牌")} rows={d.byBrand} /><List title={tr("แยกตามสาขา", "By branch", "按门店")} rows={d.byBranch} /></div>
            <div className="rounded-2xl bg-surface border border-line p-4">
              <p className="text-xs font-semibold mb-2">{tr("รายการล่าสุด", "Latest entries", "最新记录")}</p>
              <table className="w-full text-xs"><thead><tr className="text-muted border-b border-line"><th className="text-left font-medium py-1.5">{tr("เวลา", "Time", "时间")}</th><th className="text-left font-medium py-1.5">{tr("บิล", "Bill", "单据")}</th><th className="text-left font-medium py-1.5">{tr("สาขา", "Branch", "门店")}</th><th className="text-right font-medium py-1.5">{tr("แต้ม", "Points", "积分")}</th></tr></thead>
                <tbody>{d.recent.map((r, i) => (
                  <tr key={i} className="border-b border-line/50"><td className="py-1.5 whitespace-nowrap">{new Date(r.at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                    <td className="py-1.5">{r.order_no ? <a href={`/admin/sales?tab=bills&bill=${encodeURIComponent(r.order_no)}`} target="_blank" rel="noreferrer" className="font-mono text-brand hover:underline inline-flex items-center gap-1">{r.order_no}<ExternalLink size={10} /></a> : <span className="text-muted">{r.note ?? "—"}</span>}</td>
                    <td className="py-1.5 truncate max-w-[160px]">{r.branch}</td><td className="py-1.5 text-right tnum font-medium">{nf(r.pts)}</td></tr>
                ))}</tbody></table>
              {!d.recent.length ? <p className="text-xs text-muted py-3 text-center">{tr("ยังไม่มีรายการใน 30 วันนี้", "No entries in the last 30 days", "最近 30 天暂无记录")}</p> : null}
            </div>
          </>)}
        </div>
      </div>
    </div>,
    document.body,
  );
}
