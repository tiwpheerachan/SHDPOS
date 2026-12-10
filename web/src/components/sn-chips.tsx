"use client";
// ชิป SN ในตาราง/รายละเอียด — กดชิป = เปิดไทม์ไลน์ตามรอย SN (/admin/serials?sn=) · ปุ่มเล็ก = คัดลอก SN
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/components/admin/xgrid";
import { useL } from "@/lib/i18n/provider";

export function SnChips({ sns, tone = "muted", max = 4 }: { sns: (string | null | undefined)[]; tone?: "muted" | "brand"; max?: number }) {
  const L = useL();
  const [copied, setCopied] = useState<string | null>(null);
  const list = [...new Set(sns.filter((x): x is string => !!x && !!x.trim()))];
  if (!list.length) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {list.slice(0, max).map((sn) => (
        <span key={sn} className={`inline-flex items-center rounded-md border text-[11px] font-mono leading-none ${tone === "brand" ? "border-brand/40 bg-brand/5" : "border-line bg-surface2/60"}`}>
          <a href={`/admin/serials?sn=${encodeURIComponent(sn)}`} title={L("เปิดไทม์ไลน์ตามรอย SN", "Open SN trace timeline", "打开SN追踪")} className="px-1.5 py-1 hover:text-brand hover:underline">{sn}</a>
          <button type="button" aria-label={L("คัดลอก SN", "Copy SN", "复制SN")} onClick={() => { void copyText(sn); setCopied(sn); setTimeout(() => setCopied(null), 1200); }} className="px-1 py-1 text-muted hover:text-ink border-l border-line/60">
            {copied === sn ? <Check size={10} /> : <Copy size={10} />}
          </button>
        </span>
      ))}
      {list.length > max ? <span className="text-[11px] text-muted">+{list.length - max}</span> : null}
    </span>
  );
}
