"use client";
// แบบฝึก: รับโอนด้วยการสแกน SN — ของจริงในกล่องไม่ตรงใบโอนเสมอ: มีชำรุด 1 · SN นอกใบโอน 1 · ขาด 1 · ของไม่มี SN นับจริง
import { useMemo, useState } from "react";
import { ScanLine, Package, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Brief, rng, type SimProps, type Task } from "./shell";

function scenario(seed: number) {
  const r = rng(seed); const sn = () => `X1-${Math.floor(r() * 9e5 + 1e5)}`;
  const expected = Array.from({ length: 5 }, sn);
  const missing = expected[Math.floor(r() * 5)];
  const remain = expected.filter((s) => s !== missing);
  const damaged = remain[Math.floor(r() * remain.length)];
  const extra = sn();
  const docPads = 6, realPads = 6 - (r() < 0.5 ? 1 : 0);
  const boxes = [...remain, extra].sort(() => r() - 0.5).map((s) => ({ sn: s, damaged: s === damaged }));
  return { no: `TF-2612-${Math.floor(r() * 900 + 100)}`, expected, missing, damaged, extra, boxes, docPads, realPads };
}

export function ReceiveSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const sc = useMemo(() => scenario(seed), [seed]);
  const [code, setCode] = useState(""), [scanned, setScanned] = useState<{ sn: string; damaged: boolean }[]>([]), [pads, setPads] = useState(""), [ackMissing, setAckMissing] = useState(false), [msg, setMsg] = useState("");
  const scan = () => {
    const s = code.trim().toUpperCase(); if (!s) return;
    if (scanned.some((x) => x.sn === s)) setMsg(L(`${s} สแกนไปแล้ว`, `${s} already scanned`, `${s} 已扫描`));
    else { setScanned((xs) => [...xs, { sn: s, damaged: false }]); setMsg(sc.expected.includes(s) ? L(`✓ ${s} ตรงใบโอน`, `✓ ${s} on the document`, `✓ ${s} 与单据一致`) : L(`⚠ ${s} ไม่อยู่ในใบโอน (นอกใบโอน) — ระบบจะพักตรวจ`, `⚠ ${s} is not on the document — goes to inspection`, `⚠ ${s} 不在单据中 — 将暂扣检查`)); }
    setCode("");
  };
  const notScanned = sc.expected.filter((s) => !scanned.some((x) => x.sn === s));
  const submit = () => {
    const good = sc.expected.filter((s) => s !== sc.missing);
    const tasks: Task[] = [
      { label: ["สแกน SN ที่มีอยู่จริงในกล่องครบทุกตัว", "Scanned every SN physically in the box", "扫描了箱内所有实际 SN"], ok: good.every((s) => scanned.some((x) => x.sn === s)), hint: ["สแกนจากกล่องจริงทีละเครื่อง ห้ามติ๊กรับยกใบโดยไม่สแกน", "Scan each real unit; never accept the whole document blindly", "逐台扫描实物，勿整单直接确认"] },
      { label: ["ไม่สแกน/ไม่รับ SN ที่ไม่มีของจริง", "Did not receive an SN that isn't physically there", "未接收实物不存在的 SN"], ok: !scanned.some((x) => x.sn === sc.missing), hint: [`${sc.missing} อยู่ในใบโอนแต่ไม่มีในกล่อง — ต้องไม่รับเข้า`, `${sc.missing} is on the document but not in the box`, `${sc.missing} 在单据但不在箱内`] },
      { label: ["ทำเครื่องหมายเครื่องที่ชำรุด", "Flagged the damaged unit", "标记了损坏机器"], ok: scanned.some((x) => x.sn === sc.damaged && x.damaged) && scanned.filter((x) => x.damaged).length === 1, hint: [`เครื่อง ${sc.damaged} กล่องบุบ/แตก ต้องกด "ชำรุด" เพื่อแยกเข้าพักตรวจ ไม่ปนของพร้อมขาย`, `${sc.damaged} is damaged — mark it so it goes to inspection, not sellable stock`, `${sc.damaged} 损坏 — 标记后进入暂扣`] },
      { label: ["สแกน SN นอกใบโอนเพื่อให้ระบบบันทึก (ไม่ทิ้งไว้เฉย ๆ)", "Scanned the unexpected SN so it's recorded", "扫描单外 SN 以便记录"], ok: scanned.some((x) => x.sn === sc.extra), hint: [`${sc.extra} มีในกล่องแต่ไม่อยู่ในใบโอน — สแกนเพื่อให้ระบบรู้และพักตรวจ ห้ามวางขายเอง`, `${sc.extra} arrived but isn't on the document — scan it so it's quarantined`, `${sc.extra} 不在单据 — 扫描后暂扣`] },
      { label: ["ยืนยันของขาด 1 รายการ (ไม่ปิดรับแบบครบ)", "Confirmed 1 missing item (not closed as complete)", "确认缺失 1 件"], ok: ackMissing, hint: ["ของไม่ครบต้องบันทึกผลต่าง เพื่อให้ต้นทางตามของหรือปรับยอด", "Record the shortage so the sender can trace or adjust", "须记录差异以便发货方追踪"] },
      { label: ["นับสินค้าไม่มี SN ตามจริง", "Counted the non-serial item truthfully", "如实清点无 SN 商品"], ok: Number(pads) === sc.realPads, hint: [`ในกล่องมีผ้าถูพื้นจริง ${sc.realPads} แพ็ค (ใบโอนบอก ${sc.docPads}) — ใส่ตามที่นับได้จริง`, `Real count is ${sc.realPads} (document says ${sc.docPads})`, `实际 ${sc.realPads}（单据 ${sc.docPads}）`] },
    ];
    onFinish(tasks);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <Brief title={["โจทย์: ของโอนมาถึงสาขาแล้ว", "Scenario: a transfer has arrived", "情景：调拨货物已到店"]} lines={[
          [`ใบโอน ${sc.no}: หุ่นยนต์ดูดฝุ่น X1 จำนวน 5 เครื่อง + ผ้าถูพื้น ${sc.docPads} แพ็ค`, `Transfer ${sc.no}: 5× X1 + ${sc.docPads} mop packs`, `调拨单 ${sc.no}：X1 ×5 + 拖布 ${sc.docPads} 包`],
          ["เปิดกล่องดูของจริงด้านล่าง แล้วรับเข้าให้ตรงกับของที่มีจริง", "Open the box below and receive exactly what's physically there", "开箱核对实物后收货"],
        ]} />
        <div className="rounded-2xl border border-line bg-surface p-3.5">
          <p className="text-[12.5px] font-semibold text-muted mb-2 flex items-center gap-1"><Package size={14} />{L("ของจริงในกล่อง (ป้าย SN บนกล่อง)", "What's really in the box (SN labels)", "箱内实物（SN 标签）")}</p>
          <div className="grid grid-cols-2 gap-2">{sc.boxes.map((b) => (
            <div key={b.sn} className={`rounded-xl border px-3 py-2 ${b.damaged ? "border-danger/40 bg-danger/[0.04]" : "border-line"}`}>
              <p className="font-mono text-[13px] select-all">{b.sn}</p>
              <p className="text-[11.5px] text-muted">{b.damaged ? <span className="text-danger"><AlertTriangle size={11} className="inline mr-0.5" />{L("กล่องบุบ ฝาเครื่องแตก", "Dented box, cracked casing", "箱子凹陷，外壳破裂")}</span> : L("สภาพดี", "Good condition", "完好")}</p>
            </div>))}
            <div className="rounded-xl border border-line px-3 py-2 col-span-2 text-[12.5px]">🧽 {L(`ผ้าถูพื้น ${sc.realPads} แพ็ค`, `${sc.realPads} mop packs`, `拖布 ${sc.realPads} 包`)}</div>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        <div className="rounded-2xl border border-line bg-surface p-3.5">
          <p className="text-[12.5px] font-semibold text-muted mb-1.5 flex items-center gap-1"><ScanLine size={14} />{L("สแกนรับเข้า", "Scan to receive", "扫描收货")}</p>
          <div className="flex gap-2"><input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && scan()} placeholder={L("สแกน/พิมพ์ SN แล้วกด Enter", "Scan/type SN then Enter", "扫描/输入 SN 后回车")} className="flex-1 h-10 rounded-xl border border-line bg-bg px-3 text-[13px] font-mono" /><button onClick={scan} className="h-10 px-3 rounded-xl bg-brand text-white text-[13px]">{L("สแกน", "Scan", "扫描")}</button></div>
          {msg ? <p className="mt-2 text-[12.5px]">{msg}</p> : null}
          <div className="mt-2 space-y-1.5">{scanned.map((x) => { const onDoc = sc.expected.includes(x.sn); return (
            <div key={x.sn} className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-[12.5px]">
              <span className="font-mono flex-1">{x.sn}</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] ${onDoc ? "bg-ok/12 text-ok" : "bg-warn/15 text-warn"}`}>{onDoc ? L("ตรงใบโอน", "on document", "单内") : L("นอกใบโอน", "not on document", "单外")}</span>
              <label className="flex items-center gap-1 text-[11.5px]"><input type="checkbox" checked={x.damaged} onChange={(e) => setScanned((xs) => xs.map((y) => (y.sn === x.sn ? { ...y, damaged: e.target.checked } : y)))} />{L("ชำรุด", "damaged", "损坏")}</label>
              <button onClick={() => setScanned((xs) => xs.filter((y) => y.sn !== x.sn))} className="text-muted hover:text-danger text-[11px]">✕</button>
            </div>); })}</div>
          <p className="mt-2 text-[12px] text-muted">{L(`สแกนแล้ว ${scanned.length} · ในใบโอนที่ยังไม่สแกน ${notScanned.length}`, `${scanned.length} scanned · ${notScanned.length} document SNs not yet scanned`, `已扫 ${scanned.length} · 单内未扫 ${notScanned.length}`)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
          <label className="block text-[12.5px] text-muted">{L("ผ้าถูพื้นที่นับได้จริง (แพ็ค)", "Mop packs actually counted", "实际清点拖布（包）")}<input value={pads} onChange={(e) => setPads(e.target.value)} inputMode="numeric" className="mt-1 w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px] tnum" /></label>
          {notScanned.length ? <label className="flex items-start gap-2 text-[12.5px]"><input type="checkbox" className="mt-0.5" checked={ackMissing} onChange={(e) => setAckMissing(e.target.checked)} />{L(`ยืนยันว่าของขาด: ${notScanned.join(", ")} (บันทึกผลต่าง)`, `Confirm missing: ${notScanned.join(", ")} (record discrepancy)`, `确认缺失：${notScanned.join("、")}（记录差异）`)}</label> : null}
        </div>
        <button onClick={submit} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold">{L("ยืนยันรับของ & ส่งงาน", "Confirm receipt & submit", "确认收货并提交")}</button>
      </div>
    </div>
  );
}
