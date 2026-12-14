"use client";
// สแกนรับอัจฉริยะ — ช่องสแกนเดียว ยิงอะไรก็ได้ ระบบรู้เองว่าเป็นของบรรทัดไหน
//   • SN ที่คลังส่งมาในใบนี้ → ติ๊กรับที่บรรทัดของ SKU นั้นเอง (ไม่ต้องเลือกสินค้าก่อน)
//   • บาร์โค้ด/รหัสสินค้าที่ไม่ใช้ SN → นับ +1 · สินค้าที่ใช้ SN → เตือนให้สแกน SN
//   • SN ที่ไม่อยู่ในใบ → ถามคลังกลางว่าเป็นอะไร อยู่ไหน → แยกกอง "นอกใบโอน" (ไม่รับเข้าสต๊อก)
//   • สรุปก่อนยืนยัน: ครบ/ขาดรายเลข SN/นอกใบ + คัดลอกรายงานผลต่างส่งคลังกลาง
//   ใช้ state เดียวกับการสแกนรายบรรทัดเดิม (scanned/recvQty) → ปุ่ม "รับสินค้า" เดิมส่งผลจริงเหมือนเดิม
import { useEffect, useMemo, useRef, useState } from "react";
import { ScanLine, CheckCircle2, AlertTriangle, XCircle, Copy, Volume2, VolumeX, ChevronDown, PackageX, Loader2 } from "lucide-react";
import type { Transfer, TransferItem } from "@/lib/types";
import { listProducts } from "@/lib/data/repo";
import { useL } from "@/lib/i18n/provider";
import { copyText } from "@/components/admin/xgrid";

type Tone = "ok" | "warn" | "dup" | "err";
type Feed = { id: number; tone: Tone; title: string; sub?: string };
type Outside = { sn: string; message: string };

let actx: AudioContext | null = null;
function feedback(kind: Tone, mute: boolean) {
  try { navigator.vibrate?.(kind === "ok" ? 30 : kind === "err" ? [80, 40, 80] : [40, 30, 40]); } catch { /* ไม่รองรับ */ }
  if (mute) return;
  try {
    actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const tones = kind === "ok" ? [[1320, 0.07]] : kind === "warn" ? [[660, 0.09], [880, 0.09]] : kind === "dup" ? [[420, 0.08], [420, 0.08]] : [[220, 0.25]];
    let at = actx.currentTime;
    for (const [f, d] of tones) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; o.type = "square"; g.gain.value = 0.05;
      o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at + d); at += d + 0.04;
    }
  } catch { /* ไม่มีเสียง */ }
}
const up = (s: string) => s.trim().toUpperCase();
const target = (it: TransferItem) => it.qty_shipped || it.qty_requested;

export function SmartReceive({ transfer, branchId, scanned, setScanned, recvQty, setRecvQty, initialCode, onInitialUsed }: {
  transfer: Transfer; branchId: string; initialCode?: string | null; onInitialUsed?: () => void;
  scanned: Record<string, string[]>; setScanned: (fn: (s: Record<string, string[]>) => Record<string, string[]>) => void;
  recvQty: Record<string, string>; setRecvQty: (fn: (r: Record<string, string>) => Record<string, string>) => void;
}) {
  const L = useL();
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(""), [feed, setFeed] = useState<Feed[]>([]), [outside, setOutside] = useState<Outside[]>([]);
  const [mute, setMute] = useState(false), [looking, setLooking] = useState(0), [openMiss, setOpenMiss] = useState(false), [copied, setCopied] = useState(false);
  const [barcodes, setBarcodes] = useState<Map<string, string>>(new Map());
  const seq = useRef(0);

  // ดัชนี: SN ที่ส่งมา → บรรทัด · SKU/บาร์โค้ด → บรรทัด
  const snIndex = useMemo(() => {
    const m = new Map<string, { it: TransferItem; sn: string }>();
    for (const it of transfer.items) for (const s of it.shippedSerials ?? []) m.set(up(s.serialNo), { it, sn: s.serialNo });
    return m;
  }, [transfer]);
  const pids = useMemo(() => new Set(transfer.items.map((i) => i.product_id)), [transfer]);
  useEffect(() => {
    void listProducts().then((ps) => {
      const m = new Map<string, string>();
      for (const p of ps) if (pids.has(p.id)) for (const b of [...(p.barcodes ?? []), (p as { barcode?: string | null }).barcode ?? ""]) if (b) m.set(up(b), p.id);
      setBarcodes(m);
    }).catch(() => undefined);
  }, [pids]);
  useEffect(() => { inputRef.current?.focus(); }, [transfer.id]);
  // เปิดใบมาจากการสแกน SN ที่หน้ารายการ → นับ SN นั้นให้เลย (รอให้หน้ารีเซ็ตค่าตอนเปิดใบเสร็จก่อน)
  useEffect(() => {
    if (!initialCode) return;
    const t = setTimeout(() => { void handle(initialCode); onInitialUsed?.(); }, 80);
    return () => clearTimeout(t);
  }, [initialCode, transfer.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const push = (tone: Tone, title: string, sub?: string) => { feedback(tone, mute); setFeed((f) => [{ id: ++seq.current, tone, title, sub }, ...f].slice(0, 6)); };
  const itemByCode = (c: string) => transfer.items.find((i) => up(i.sku) === c || barcodes.get(c) === i.product_id);

  async function handle(raw: string) {
    const c = up(raw);
    if (!c) return;
    // 1) SN ที่คลังส่งมาในใบนี้
    const hit = snIndex.get(c);
    if (hit) {
      const cur = scanned[hit.it.product_id] ?? [];
      if (cur.some((x) => up(x) === c)) return push("dup", L("สแกนไปแล้ว", "Already scanned", "已扫描"), `${hit.it.name} · ${hit.sn}`);
      setScanned((s) => ({ ...s, [hit.it.product_id]: [...(s[hit.it.product_id] ?? []), hit.sn] }));
      return push("ok", `${hit.it.name}`, `SN ${hit.sn} · ${cur.filter((x) => snIndex.has(up(x))).length + 1}/${target(hit.it)}`);
    }
    if (outside.some((o) => up(o.sn) === c)) return push("dup", L("SN นี้อยู่ในกองนอกใบโอนแล้ว", "Already set aside", "已列为单外"), raw.trim());
    // 2) บาร์โค้ด/รหัสสินค้า
    const it = itemByCode(c);
    if (it) {
      if (it.isSerialized) return push("warn", L("สินค้านี้ต้องสแกน SN ทีละชิ้น", "This item needs its SN scanned", "该商品需扫描序列号"), it.name);
      const n = Number(recvQty[it.product_id] ?? 0) + 1;
      if (n > target(it)) return push("warn", L("เกินจำนวนที่คลังส่งมา", "More than shipped", "超出发货数量"), `${it.name} · ${L("ส่งมา", "shipped", "发货")} ${target(it)}`);
      setRecvQty((r) => ({ ...r, [it.product_id]: String(n) }));
      return push("ok", it.name, `${n}/${target(it)}`);
    }
    if (c === up(transfer.transfer_no)) return push("warn", L("ใบนี้เปิดอยู่แล้ว — สแกนสินค้าต่อได้เลย", "This transfer is already open", "此单已打开"));
    // 3) ไม่อยู่ในใบ → ถามคลังกลางว่าเป็นอะไร
    setLooking((n) => n + 1);
    try {
      const r = await fetch(`/api/pos/serial-lookup?branch_id=${encodeURIComponent(branchId)}&sn=${encodeURIComponent(raw.trim())}&ow=1`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      const ow = j.ow as { found?: boolean; sku?: string; branch_label?: string | null; status_th?: string } | undefined;
      const missing = (transfer.missing_items ?? []).find((m) => ow?.sku && up(m.sku) === up(ow.sku));
      const msg = missing
        ? L(`เป็นสินค้า ${missing.name} ที่ยังไม่มีใน POS — กด “เพิ่มเข้า POS” ด้านบนก่อน แล้วสแกนใหม่`, `${missing.name} isn't in POS yet — add it above, then rescan`, "商品尚未在 POS 中")
        : ow?.found
          ? L(`ไม่ได้อยู่ในใบนี้ · เป็น ${ow.sku} · อยู่ ${ow.branch_label ?? "—"} · ${ow.status_th ?? ""}`, `Not in this transfer · ${ow.sku} · at ${ow.branch_label ?? "—"} · ${ow.status_th ?? ""}`, `不在本单 · ${ow.sku}`)
          : j.found
            ? L(`ไม่ได้อยู่ในใบนี้ · ในระบบ POS เป็น ${j.sku ?? "?"} (${j.branch_label ?? "—"})`, `Not in this transfer · POS says ${j.sku ?? "?"}`, "不在本单")
            : L("ไม่รู้จักรหัสนี้ทั้งใน POS และคลังกลาง", "Unknown in POS and the central warehouse", "POS 与总仓均无此码");
      if (missing) return push("warn", L("สินค้ายังไม่มีใน POS", "Product not in POS", "商品不在 POS"), msg);
      // SKU เดียวกับบรรทัดในใบ → แนบไปกับบรรทัดนั้น: ตอนกดรับ ระบบบันทึกเป็น "SN นอกใบโอน" (พักตรวจ ไม่เข้าสต๊อก) ให้คลังพิสูจน์ที่มา
      const sameSku = ow?.sku ? transfer.items.find((i) => i.isSerialized && up(i.sku) === up(ow.sku!)) : undefined;
      if (sameSku) setScanned((sc) => ({ ...sc, [sameSku.product_id]: [...(sc[sameSku.product_id] ?? []), raw.trim()] }));
      setOutside((o) => [...o, { sn: raw.trim(), message: sameSku ? `${msg} · ${L("จะบันทึกเป็นผลต่างตอนกดรับ (พักตรวจ)", "will be logged as a discrepancy on receive", "收货时记为差异")}` : msg }]);
      push("err", L("นอกใบโอน — แยกไว้ ไม่รับเข้าสต๊อก", "Not in this transfer — set aside", "不在本单 — 已隔离"), `${raw.trim()} · ${msg}`);
    } finally { setLooking((n) => n - 1); }
  }

  // สรุปความคืบหน้า + ขาดรายเลข SN
  const rows = transfer.items.map((it) => {
    const shippedSns = (it.shippedSerials ?? []).map((s) => s.serialNo);
    const shippedSet = new Set(shippedSns.map(up));
    const mine = new Set((scanned[it.product_id] ?? []).map(up));
    const got = it.isSerialized ? [...mine].filter((x) => shippedSet.has(x)).length : Number(recvQty[it.product_id] ?? 0);
    const missSns = it.isSerialized ? shippedSns.filter((s) => !mine.has(up(s))) : [];
    return { it, got, need: target(it), missSns, missQty: Math.max(0, target(it) - got) };
  });
  const totalNeed = rows.reduce((s, r) => s + r.need, 0), totalGot = rows.reduce((s, r) => s + Math.min(r.got, r.need), 0);
  const missCount = rows.reduce((s, r) => s + r.missQty, 0);
  const pct = totalNeed ? Math.round((totalGot / totalNeed) * 100) : 0;

  function report() {
    const lines = [
      `${L("รายงานผลต่างการรับสินค้า", "Receiving discrepancy report", "收货差异报告")} · ${transfer.transfer_no}`,
      `${L("รับแล้ว", "Received", "已收")} ${totalGot}/${totalNeed}`,
      ...rows.filter((r) => r.missQty).map((r) => `- ${L("ขาด", "Missing", "缺")} ${r.it.sku} ${r.it.name} ×${r.missQty}${r.missSns.length ? ` · SN: ${r.missSns.join(", ")}` : ""}`),
      ...(transfer.missing_items ?? []).map((m) => `- ${L("ยังไม่มีใน POS (ยังไม่ได้รับ)", "Not in POS (not received)", "不在POS")} ${m.sku} ${m.name} ×${m.qty}`),
      ...outside.map((o) => `- ${L("นอกใบโอน", "Not in transfer", "单外")} SN ${o.sn} · ${o.message}`),
    ];
    void copyText(lines.join("\n")).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  }

  const toneCls: Record<Tone, string> = { ok: "border-ok/30 bg-ok/5", warn: "border-warn/40 bg-warn/5", dup: "border-line bg-surface2/60", err: "border-danger/30 bg-danger/5" };
  const ToneIcon = ({ t }: { t: Tone }) => t === "ok" ? <CheckCircle2 size={15} className="text-ok" /> : t === "err" ? <XCircle size={15} className="text-danger" /> : <AlertTriangle size={15} className={t === "warn" ? "text-warn" : "text-muted"} />;

  return (
    <div className="rounded-2xl border border-brand/30 bg-brand/[0.03] p-3 space-y-3" data-guide="pos-transfer-smart-receive">
      <div className="flex items-center gap-2">
        <ScanLine size={16} className="text-brand" />
        <p className="text-sm font-semibold flex-1">{L("สแกนรับอัจฉริยะ — ยิงอะไรก็ได้ ระบบจับคู่ให้เอง", "Smart receive — scan anything, it matches itself", "智能收货 — 任意扫描自动匹配")}</p>
        <button onClick={() => setMute(!mute)} title={mute ? L("เปิดเสียง", "Sound on", "开声音") : L("ปิดเสียง", "Mute", "静音")} className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:bg-surface2">{mute ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const v = code; setCode(""); void handle(v); inputRef.current?.focus(); }} className="relative">
        <input ref={inputRef} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" inputMode="text"
          placeholder={L("สแกน SN / บาร์โค้ดสินค้า (กด Enter)", "Scan SN / product barcode (Enter)", "扫描序列号/条码（回车）")}
          className="w-full h-12 rounded-xl border-2 border-brand/40 focus:border-brand bg-surface px-4 text-base font-mono outline-none" />
        {looking ? <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" /> : null}
      </form>

      {/* ความคืบหน้าทั้งใบ */}
      <div>
        <div className="flex items-center justify-between text-xs mb-1"><span className="text-muted">{L("รับแล้ว", "Received", "已收")}</span><span className="tnum font-semibold">{totalGot}/{totalNeed} · {pct}%</span></div>
        <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full transition-all ${pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} /></div>
        <div className="mt-2 grid gap-1">
          {rows.map((r) => (
            <div key={r.it.product_id} className="flex items-center gap-2 text-[11.5px]">
              <span className={`w-2 h-2 rounded-full shrink-0 ${r.got >= r.need ? "bg-ok" : r.got > 0 ? "bg-warn" : "bg-line"}`} />
              <span className="flex-1 truncate">{r.it.name}</span>
              <span className="tnum text-muted">{r.it.isSerialized ? "SN " : ""}{r.got}/{r.need}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ผลสแกนล่าสุด */}
      {feed.length ? <div className="space-y-1">{feed.map((f, i) => (
        <div key={f.id} className={`rounded-lg border px-2.5 py-1.5 flex items-start gap-2 ${toneCls[f.tone]} ${i ? "opacity-70" : ""}`}>
          <ToneIcon t={f.tone} /><span className="min-w-0"><span className="block text-xs font-medium truncate">{f.title}</span>{f.sub ? <span className="block text-[10.5px] text-muted truncate">{f.sub}</span> : null}</span>
        </div>))}</div> : null}

      {/* กองนอกใบโอน */}
      {outside.length ? (
        <div className="rounded-xl border border-danger/30 bg-danger/[0.04] p-2.5">
          <p className="text-xs font-semibold text-danger flex items-center gap-1.5"><PackageX size={13} />{L(`นอกใบโอน ${outside.length} ชิ้น — แยกเก็บ ไม่รับเข้าสต๊อก แจ้งคลังกลาง`, `${outside.length} not in transfer — keep aside, notify warehouse`, `单外 ${outside.length} 件`)}</p>
          <ul className="mt-1.5 space-y-1">{outside.map((o) => (
            <li key={o.sn} className="text-[11px] flex items-start gap-2"><span className="font-mono shrink-0">{o.sn}</span><span className="text-muted flex-1">{o.message}</span>
              <button onClick={() => { setOutside((x) => x.filter((y) => y.sn !== o.sn)); setScanned((sc) => Object.fromEntries(Object.entries(sc).map(([k, v]) => [k, v.filter((z) => up(z) !== up(o.sn))]))); }} className="text-muted hover:text-danger shrink-0">{L("ลบ", "Remove", "删除")}</button></li>))}</ul>
        </div>
      ) : null}

      {/* สรุปก่อนยืนยัน */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {missCount ? (
          <button onClick={() => setOpenMiss(!openMiss)} className="inline-flex items-center gap-1 text-warn font-medium">
            <AlertTriangle size={13} />{L(`ยังขาด ${missCount} ชิ้น`, `${missCount} still missing`, `仍缺 ${missCount} 件`)}<ChevronDown size={13} className={openMiss ? "rotate-180" : ""} />
          </button>
        ) : <span className="inline-flex items-center gap-1 text-ok font-medium"><CheckCircle2 size={13} />{L("ครบตามที่คลังส่งมา", "Everything shipped is here", "与发货一致")}</span>}
        {missCount || outside.length || transfer.missing_items?.length ? (
          <button onClick={report} className="ml-auto inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-line hover:bg-surface2">
            <Copy size={12} />{copied ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกรายงานผลต่าง ส่งคลังกลาง", "Copy discrepancy report", "复制差异报告")}
          </button>
        ) : null}
      </div>
      {openMiss && missCount ? (
        <div className="rounded-xl border border-line bg-surface p-2.5 space-y-1.5 max-h-48 overflow-auto">
          {rows.filter((r) => r.missQty).map((r) => (
            <div key={r.it.product_id} className="text-[11px]">
              <p className="font-medium">{r.it.name} <span className="text-muted">· {L("ขาด", "missing", "缺")} {r.missQty}</span></p>
              {r.missSns.length ? <p className="font-mono text-muted break-all">{r.missSns.join(", ")}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
      <p className="text-[10.5px] text-muted">{L("ตรวจครบแล้วกด “รับสินค้า” ด้านล่าง — ระบบส่งเฉพาะชิ้นที่สแกนได้จริงให้คลังกลาง ส่วนที่ขาดยังรับเพิ่มภายหลังได้", "When done, press Receive below — only what you scanned is confirmed; the rest can be received later", "完成后按下方收货")}</p>
    </div>
  );
}

/** สแกนเพื่อเปิดใบ: QR/เลขใบโอน หรือ SN ใดก็ได้ในกล่อง → หาใบขาเข้าที่มี SN นั้นแล้วเปิดให้ */
export function ScanToOpen({ list, branchId, onOpen }: { list: Transfer[]; branchId: string; onOpen: (tr: Transfer, code: string | null) => void }) {
  const L = useL();
  const [v, setV] = useState(""), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function go(raw: string) {
    const c = up(raw);
    if (!c) return;
    const incoming = list.filter((t) => t.to_branch_id === branchId);
    const byNo = list.find((t) => up(t.transfer_no) === c || up(t.id) === c);
    if (byNo) { setMsg({ ok: true, text: `${L("เปิดใบ", "Opened", "已打开")} ${byNo.transfer_no}` }); return onOpen(byNo, null); }
    const active = (t: Transfer) => ["in_transit", "shipped", "partial_received"].includes(t.status);
    const bySn = [...incoming].sort((a, b) => Number(active(b)) - Number(active(a)))
      .find((t) => t.items.some((i) => (i.shippedSerials ?? []).some((s) => up(s.serialNo) === c)));
    if (bySn) { setMsg({ ok: true, text: `${L("SN นี้อยู่ในใบ", "This SN is in", "该序列号在")} ${bySn.transfer_no}` }); return onOpen(bySn, active(bySn) ? raw.trim() : null); }
    setMsg({ ok: false, text: L("ไม่พบใบโอนขาเข้าที่มีรหัสนี้ — ลองกดรีเฟรชรายการ หรือสแกนในใบที่เปิดอยู่", "No incoming transfer has this code — refresh the list", "未找到含此码的调入单") });
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(v); setV(""); }} className="flex flex-wrap items-center gap-2" data-guide="pos-transfer-scan-open">
      <div className="relative flex-1 min-w-[240px] max-w-md">
        <ScanLine size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand" />
        <input value={v} onChange={(e) => setV(e.target.value)} autoComplete="off"
          placeholder={L("สแกน QR ใบโอน หรือ SN ใดก็ได้ในกล่อง เพื่อเปิดใบรับ", "Scan the transfer QR or any SN in the box to open", "扫描调拨单二维码或箱内任一序列号")}
          className="w-full h-10 rounded-xl border border-brand/30 focus:border-brand bg-surface pl-9 pr-3 text-sm outline-none" />
      </div>
      {msg ? <span className={`text-xs ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</span> : null}
    </form>
  );
}
