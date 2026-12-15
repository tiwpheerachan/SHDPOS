"use client";
// หน้าเอกสาร (แชร์ได้) — A4 พร้อมพิมพ์ · ดาวน์โหลด PDF · คัดลอกลิงก์ · แชร์ · QR ตรวจสอบ
//   ข้อมูลจาก /api/doc/[token] (ลิงก์ลงลายเซ็น) · ไม่มีเมนูของระบบ
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Printer, Download, Link2, Share2, Loader2, Check, Lock } from "lucide-react";
import type { DocPayload } from "@/lib/doc-types";
import { DocSheet } from "@/components/doc-sheet";
import { useL } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";


export default function DocPage() {
  const { token } = useParams<{ token: string }>();
  const L = useL();
  const [doc, setDoc] = useState<DocPayload | null>(null), [err, setErr] = useState<{ msg: string; login?: boolean } | null>(null);
  const [exp, setExp] = useState<string | null>(null), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  const [tax, setTax] = useState<TaxState | null>(null);
  const paper = useRef<HTMLDivElement>(null), zoomBox = useRef<HTMLDivElement>(null);
  // ?embed=1 = แสดงในหน้าต่างดูเอกสารของระบบ (ไม่มีแถบเครื่องมือ · ย่อ A4 ให้พอดีความกว้าง · ให้หน้าหลักสั่ง PDF/พิมพ์ได้)
  const [embed, setEmbed] = useState(false), [scale, setScale] = useState(1);
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("embed") === "1";
    setEmbed(e);
    if (!e) return;
    const fit = () => setScale(Math.min(1, (window.innerWidth - 24) / 794));
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    fetch(`/api/doc/${token}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) setErr({ msg: j.error, login: j.login }); else { setDoc(j.doc); setExp(j.expires_at); setTax(j.tax ?? null); document.title = `${j.doc.title} ${j.doc.doc_no}`; } })
      .catch(() => setErr({ msg: tr("โหลดเอกสารไม่สำเร็จ", "Failed to load document", "单据加载失败") }));
  }, [token]);
  const url = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";

  async function pdf() {
    if (!paper.current || !doc) return;
    setBusy(true);
    const el = paper.current, prev = { minHeight: el.style.minHeight, boxShadow: el.style.boxShadow };
    // ความสูงขั้นต่ำ A4 บนจอ + การปัดเศษ px→mm ทำให้เกิดหน้าว่างท้าย PDF → ตอนสร้างใช้ความสูงตามเนื้อหา
    el.style.minHeight = "auto"; el.style.boxShadow = "none";
    const z = zoomBox.current, prevZoom = z?.style.zoom ?? "";
    if (z) z.style.zoom = "1";
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      await html2pdf().set({ margin: 0, filename: `${doc.doc_no}-${doc.kind}.pdf`, image: { type: "jpeg", quality: 0.96 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }, pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".avoid-break"] } }).from(el).save();
    } finally { el.style.minHeight = prev.minHeight; el.style.boxShadow = prev.boxShadow; if (z) z.style.zoom = prevZoom; setBusy(false); }
  }
  useEffect(() => {
    if (!doc) return;
    (window as unknown as { __docActions?: unknown }).__docActions = { pdf: () => pdf(), print: () => window.print(), busy: () => busy };
    window.parent?.postMessage({ type: "doc-ready", kind: doc.kind, doc_no: doc.doc_no }, window.location.origin);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  async function copy() { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ } }
  async function share() { if (navigator.share && doc) { try { await navigator.share({ title: `${doc.title} ${doc.doc_no}`, url }); } catch { /* ยกเลิก */ } } else void copy(); }

  if (err) return (
    <main className="min-h-screen grid place-items-center bg-[#f3f4f6] p-6">
      <div className="max-w-sm text-center space-y-3 bg-white rounded-2xl shadow p-8">
        {err.login ? <Lock className="mx-auto text-gray-400" /> : null}
        <p className="text-sm text-gray-700">{err.msg}</p>
        {err.login ? <a href={`/sso/login?next=${encodeURIComponent(`/doc/${token}`)}`} className="inline-block text-sm font-medium text-white bg-gray-900 rounded-xl px-4 py-2">{L("เข้าสู่ระบบ", "Sign in", "登录")}</a> : null}
      </div>
    </main>
  );
  if (!doc) return <main className="min-h-screen grid place-items-center bg-[#f3f4f6] text-gray-500 text-sm gap-2"><Loader2 className="animate-spin" />{L("กำลังโหลดเอกสาร…", "Loading document…", "正在加载单据…")}</main>;

  return (
    <main className={`min-h-screen print:bg-white ${embed ? "bg-[#eef0f3]" : "bg-[#e5e7eb]"}`}>
      <style>{`@page { size: A4; margin: 0 } @media print { .no-print { display: none !important } .sheet { box-shadow: none !important; margin: 0 !important } }`}</style>
      <div className={`no-print sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-gray-200 ${embed ? "hidden" : ""}`}>
        <div className="max-w-[210mm] mx-auto px-4 py-2.5 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-gray-900 mr-auto">{doc.title} <span className="font-mono text-gray-500 font-normal" translate="no">{doc.doc_no}</span>{doc.internal ? <span className="ml-2 text-[11px] text-red-600">{L("เอกสารภายใน", "Internal document", "内部单据")}</span> : null}</p>
          <Btn onClick={() => void pdf()} icon={busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} label={L("ดาวน์โหลด PDF", "Download PDF", "下载 PDF")} primary />
          <Btn onClick={() => window.print()} icon={<Printer size={14} />} label={L("พิมพ์", "Print", "打印")} />
          <Btn onClick={() => void copy()} icon={copied ? <Check size={14} /> : <Link2 size={14} />} label={copied ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์", "Copy link", "复制链接")} />
          {!doc.internal ? <Btn onClick={() => void share()} icon={<Share2 size={14} />} label={L("แชร์", "Share", "分享")} /> : null}
        </div>
      </div>

      {doc.kind === "receipt" && tax && !embed ? <TaxRequestCard token={token} tax={tax} onSent={() => setTax({ ...tax, pending: true })} /> : null}
      <div ref={zoomBox} className={`print:py-0 ${embed ? "py-3 px-3" : "py-6 px-2"}`} style={embed ? { zoom: scale } : undefined}>
        <DocSheet ref={paper} doc={doc} url={url} exp={exp} />
      </div>
    </main>
  );
}

function Btn({ onClick, icon, label, primary }: { onClick: () => void; icon: React.ReactNode; label: string; primary?: boolean }) {
  return <button onClick={onClick} className={`h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 ${primary ? "bg-gray-900 text-white hover:bg-gray-800" : "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50"}`}>{icon}{label}</button>;
}

// ── ลูกค้าขอใบกำกับภาษีเต็มรูปจากลิงก์/QR บนใบเสร็จ ──
type TaxState = { eligible: boolean; issued: { invoice_no: string; url: string } | null; pending: boolean };
function TaxRequestCard({ token, tax, onSent }: { token: string; tax: TaxState; onSent: () => void }) {
  const L = useL();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(false);
  const [f, setF] = useState({ name: "", tax_id: "", branch_no: "", address: "", phone: "", contact: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function submit() {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/doc/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ buyer: { name: f.name, tax_id: f.tax_id, branch_no: f.branch_no, address: f.address, phone: f.phone }, contact: f.contact }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setDone(true); setOpen(false); onSent();
    } catch (e) { setErr(e instanceof Error ? e.message : L("ส่งคำขอไม่สำเร็จ", "Failed to send request", "提交申请失败")); } finally { setBusy(false); }
  }
  const box = "no-print max-w-[210mm] mx-auto mt-4 mx-2 sm:mx-auto rounded-2xl border px-4 py-3";
  const inp = "w-full h-10 px-3 rounded-xl border border-gray-300 bg-white text-sm outline-none focus:border-gray-900";
  if (tax.issued) return (
    <div className={`${box} border-emerald-300 bg-emerald-50 flex flex-wrap items-center gap-3`}>
      <p className="text-sm text-emerald-800 flex-1">{L("ออกใบกำกับภาษีเต็มรูปแล้ว เลขที่", "Full tax invoice issued, no.", "已开具完整增值税发票，编号")} <b className="font-mono" translate="no">{tax.issued.invoice_no}</b></p>
      <a href={tax.issued.url} className="h-9 px-4 rounded-xl bg-emerald-700 text-white text-xs font-medium inline-flex items-center">{L("ดูใบกำกับภาษี", "View tax invoice", "查看增值税发票")}</a>
    </div>
  );
  if (!tax.eligible) return null;
  return (
    <div className={`${box} ${tax.pending || done ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"}`}>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-gray-800 flex-1">{tax.pending || done ? L("ส่งคำขอใบกำกับภาษีเต็มรูปแล้ว — สาขากำลังดำเนินการ เมื่อออกแล้วลิงก์นี้จะมีปุ่มดูใบกำกับภาษี", "Full tax invoice requested — the branch is processing it. Once issued, this link will show a button to view it", "已提交完整增值税发票申请 — 门店处理中，开具后此链接将显示查看按钮") : L("ต้องการใบกำกับภาษีเต็มรูป? กรอกข้อมูลผู้เสียภาษีได้ที่นี่", "Need a full tax invoice? Enter your taxpayer details here", "需要完整增值税发票？请在此填写纳税人信息")}</p>
        <button onClick={() => setOpen(!open)} className="h-9 px-4 rounded-xl bg-gray-900 text-white text-xs font-medium">{open ? L("ปิด", "Close", "关闭") : tax.pending || done ? L("แก้ไขข้อมูลคำขอ", "Edit request", "修改申请信息") : L("ขอใบกำกับภาษีเต็มรูป", "Request full tax invoice", "申请完整增值税发票")}</button>
      </div>
      {open ? (
        <div className="mt-3 grid sm:grid-cols-2 gap-2">
          <input className={inp} placeholder={L("ชื่อผู้ซื้อ / บริษัท *", "Buyer / company name *", "购买方 / 公司名称 *")} value={f.name} onChange={set("name")} />
          <input className={`${inp} font-mono`} placeholder={L("เลขประจำตัวผู้เสียภาษี 13 หลัก *", "Tax ID (13 digits) *", "纳税人识别号（13 位）*")} inputMode="numeric" value={f.tax_id} onChange={set("tax_id")} />
          <input className={`${inp} font-mono`} placeholder={L("สาขา (ว่าง = สำนักงานใหญ่)", "Branch (blank = head office)", "分支机构（留空 = 总部）")} inputMode="numeric" value={f.branch_no} onChange={set("branch_no")} />
          <input className={inp} placeholder={L("โทรศัพท์", "Phone", "电话")} inputMode="tel" value={f.phone} onChange={set("phone")} />
          <textarea className={`${inp} h-auto py-2 sm:col-span-2`} rows={2} placeholder={L("ที่อยู่ตามทะเบียน *", "Registered address *", "注册地址 *")} value={f.address} onChange={set("address")} />
          <input className={`${inp} sm:col-span-2`} placeholder={L("ช่องทางติดต่อกลับ (อีเมล / LINE) — ไม่บังคับ", "Contact (email / LINE) — optional", "回访联系方式（邮箱 / LINE）— 选填")} value={f.contact} onChange={set("contact")} />
          {err ? <p className="sm:col-span-2 text-sm text-red-600">{err}</p> : null}
          <p className="sm:col-span-2 text-[11px] text-gray-500">{L("ข้อมูลนี้ใช้ออกใบกำกับภาษีของบิลนี้เท่านั้น", "This information is used only to issue the tax invoice for this bill", "此信息仅用于开具本账单的增值税发票")}</p>
          <div className="sm:col-span-2 flex justify-end"><button disabled={busy} onClick={() => void submit()} className="h-10 px-5 rounded-xl bg-gray-900 text-white text-sm font-medium disabled:opacity-50 inline-flex items-center gap-2">{busy ? <Loader2 size={15} className="animate-spin" /> : null}{L("ส่งคำขอ", "Submit request", "提交申请")}</button></div>
        </div>
      ) : null}
    </div>
  );
}
