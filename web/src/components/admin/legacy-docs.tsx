"use client";
// =====================================================================
// เอกสารแนบของบิลระบบเดิม (Lark ผ่าน Dataverse) — ใช้ร่วม: แผงรายละเอียดบิล + คอลัมน์หลักฐานในชีตยอดขาย
//   โหลดสดเท่านั้น (ลิงก์ ~15 นาที) ไม่เก็บไฟล์/ลิงก์ในระบบเรา · ดู = finance.view · ดาวน์โหลด/คัดลอก = finance.docs_export (ผ่านเซิร์ฟเวอร์ บันทึกทุกครั้ง)
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, Loader2, Paperclip } from "lucide-react";
import { Lightbox, type LightboxItem } from "@/components/ui/lightbox";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { tr } from "@/lib/i18n/tr";

export type LegacyDoc = { key: string; doc_type: string; mime: string | null; size_bytes: number | null; url: string; expires_at: string | null };

export const docLabel = (t: string) => ({ transfer_slip: tr("สลิปโอน", "Transfer slip", "转账凭证"), invoice: tr("ใบแจ้งหนี้/ใบกำกับ", "Invoice", "发票"), receipt: tr("ใบเสร็จ", "Receipt", "收据"),
  po: "PO", tax_invoice: tr("ใบกำกับภาษี", "Tax invoice", "增值税发票") } as Record<string, string>)[t] ?? t;
export const docExpired = (d: LegacyDoc) => !!d.expires_at && Date.now() > +new Date(d.expires_at) - 30_000;
const isImg = (d: LegacyDoc) => !!d.mime?.startsWith("image/");

export async function fetchLegacyDocs(bill: string): Promise<{ docs: LegacyDoc[]; failed: number }> {
  const r = await fetch(`/api/admin/legacy-docs?bill=${encodeURIComponent(bill)}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
  return { docs: j.docs ?? [], failed: j.failed ?? 0 };
}

/** หน้าต่างดูเอกสารเต็มจอ — เลื่อนได้หลายเอกสาร · ดาวน์โหลด/คัดลอกถ้ามีสิทธิ์ */
export function LegacyDocsLightbox({ bill, billNo, docs, index, onClose }: { bill: string; billNo: string; docs: LegacyDoc[]; index: number; onClose: () => void }) {
  const { employee } = useSession();
  const canExport = can(employee, "finance.docs_export");
  const items: LightboxItem[] = docs.map((d, k) => {
    const ext = (d.mime?.split("/")[1] ?? "bin").replace("jpeg", "jpg").replace(/[^a-z0-9]/gi, "");
    const file = (action: string) => `/api/admin/legacy-docs?bill=${encodeURIComponent(bill)}&file=${encodeURIComponent(d.key)}&action=${action}`;
    return { url: d.url, name: `${docLabel(d.doc_type)} · ${billNo}${docs.length > 1 ? ` (${k + 1})` : ""}`, fileName: `${billNo}_${d.doc_type}_${k + 1}.${ext}`,
      type: d.mime ?? "application/octet-stream", size: d.size_bytes ?? undefined, noExport: !canExport, downloadUrl: file("download"), copyUrl: file("copy") };
  });
  return <Lightbox items={items} index={index} onClose={onClose}
    note={canExport ? tr("มีข้อมูลบัญชีธนาคาร — ใช้เฉพาะงานภายใน · การดู/ดาวน์โหลด/คัดลอกถูกบันทึกไว้", "Contains bank details — internal use only · views, downloads and copies are logged", "含银行信息 — 仅限内部使用 · 查看/下载/复制均会记录")
      : tr("มีข้อมูลบัญชีธนาคาร — ดาวน์โหลด/คัดลอกต้องมีสิทธิ์ “ดาวน์โหลด/คัดลอกเอกสารแนบ”", "Contains bank details — downloading/copying needs the “Download/copy attachments” permission", "含银行信息 — 下载/复制需「下载/复制附件」权限")} />;
}

/** ในช่องหลักฐานของชีต: ชี้เมาส์ = เห็นรูปทันที · กด = เต็มจอ (ไม่โหลดทุกแถวล่วงหน้า เพราะทุกการเปิดถูกบันทึกและต้องดึงทีละบิล) */
export function LegacyDocsCell({ bill, billNo }: { bill: string; billNo: string }) {
  const { employee } = useSession();
  const [docs, setDocs] = useState<LegacyDoc[] | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [peek, setPeek] = useState<DOMRect | null>(null), [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), inflight = useRef<Promise<LegacyDoc[] | null> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const load = useCallback((): Promise<LegacyDoc[] | null> => {
    if (docs && !docs.some(docExpired)) return Promise.resolve(docs);
    if (inflight.current) return inflight.current;
    setBusy(true); setErr("");
    const p = fetchLegacyDocs(bill).then(
      (r) => { if (r.failed && !r.docs.length) { setErr(tr("โหลดเอกสารไม่สำเร็จ", "Couldn't load documents", "文件加载失败")); return null; } setDocs(r.docs); return r.docs; },
      (e) => { setErr(e instanceof Error ? e.message : String(e)); return null; },
    ).finally(() => { setBusy(false); inflight.current = null; });
    inflight.current = p;
    return p;
  }, [bill, docs]);
  if (!can(employee, "finance.view")) return null;
  const enter = () => { timer.current = setTimeout(() => { const r = btn.current?.getBoundingClientRect(); if (r) setPeek(r); void load(); }, 350); };
  const leave = () => { if (timer.current) clearTimeout(timer.current); setPeek(null); };
  const click = async () => { leave(); const d = await load(); if (d?.length) setOpen(true); };
  const none = docs?.length === 0, up = !!peek && peek.top > window.innerHeight / 2, shown = docs?.slice(0, 4) ?? [];
  return (
    <span onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} className="inline-flex shrink-0">
      <button ref={btn} onMouseEnter={enter} onMouseLeave={leave} onClick={() => void click()} disabled={none} aria-label={tr("ดูเอกสารแนบจาก Lark", "View Lark attachments", "查看 Lark 附件")}
        className={`h-[26px] px-1.5 rounded-[5px] border text-[10.5px] inline-flex items-center gap-1 transition ${none ? "border-transparent text-muted/50" : err ? "border-danger/40 text-danger" : "border-line bg-surface2 text-muted hover:text-ink hover:ring-2 hover:ring-brand/50"}`}>
        {busy ? <Loader2 size={12} className="animate-spin" /> : <Paperclip size={12} />}
        {none ? tr("ไม่มีเอกสาร", "None", "无") : docs ? docs.length : "Lark"}
      </button>
      {peek && !open ? createPortal(
        <div className="fixed z-[110] pointer-events-none rounded-xl border border-line bg-surface shadow-pop p-1.5" style={{ left: Math.max(8, Math.min(peek.left - 140, window.innerWidth - 350)), top: up ? undefined : peek.bottom + 6, bottom: up ? window.innerHeight - peek.top + 6 : undefined }}>
          {err ? <p className="px-2 py-1 text-[11.5px] text-danger max-w-[320px]">{err}</p>
            : !docs ? <p className="px-3 py-4 text-[11.5px] text-muted inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{tr("กำลังโหลดเอกสาร…", "Loading documents…", "正在加载文件…")}</p>
            : none ? <p className="px-2 py-1 text-[11.5px] text-muted">{tr("บิลนี้ไม่มีเอกสารแนบ", "No attachments for this bill", "此单据无附件")}</p>
            : <>
              <div className={shown.length > 1 ? "grid grid-cols-2 gap-1.5" : ""}>
                {shown.map((d) => isImg(d)
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img key={d.key} src={d.url} alt={docLabel(d.doc_type)} referrerPolicy="no-referrer" className={`block rounded-lg object-contain ${shown.length > 1 ? "w-[155px] h-[180px] bg-surface2/50" : "max-w-[320px] max-h-[360px]"}`} />
                  : <span key={d.key} className="w-[155px] h-[120px] rounded-lg bg-surface2/60 grid place-items-center text-muted text-[11px]"><span className="text-center"><FileText size={24} className="mx-auto mb-1" />{docLabel(d.doc_type)}</span></span>)}
              </div>
              <p className="px-1 pt-1 text-[10.5px] text-muted">{docs.length > 1 ? tr(`${docs.length} เอกสาร · `, `${docs.length} documents · `, `${docs.length} 个文件 · `) : ""}{tr("กดเพื่อเปิดเต็มจอ", "click to open full screen", "点击全屏查看")}</p>
            </>}
        </div>, document.body) : null}
      {open && docs?.length ? <LegacyDocsLightbox bill={bill} billNo={billNo} docs={docs} index={0} onClose={() => setOpen(false)} /> : null}
    </span>
  );
}
