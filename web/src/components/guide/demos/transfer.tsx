"use client";
// ตัวอย่างหน้าจอ "โอนย้ายสินค้า" (ข้อมูลสมมติ ไม่ใช่ข้อมูลจริง) — เลียนแบบหน้า /admin/transfers ให้ผู้เรียนเห็นภาพแม้ระบบยังไม่มีใบโอน
//   ชิ้นส่วนพื้นฐานอยู่ใน ./kit.tsx · ลงทะเบียนคีย์ใน TRANSFER_DEMOS ด้านล่าง (คีย์ละบรรทัด — scripts/check-guide.cjs อ่านคีย์จากตรงนี้)
import type { ComponentType, ReactNode } from "react";
import { Frame, Pill, Btn, Row, Steps, useTx } from "./kit";

type LF = (th: string, en: string, zh: string) => string;
function useL(): LF { const tx = useTx(); return (th, en, zh) => tx([th, en, zh]); }

// ── ข้อมูลสมมติที่ใช้ซ้ำ ──
const TF = "TF-261204-A7K2";
const RT = "RT-261206-K3W9";
const brA = (L: LF) => L("สาขา A", "Branch A", "门店 A");
const brB = (L: LF) => L("สาขา B", "Branch B", "门店 B");
const brC = (L: LF) => L("สาขา C", "Branch C", "门店 C");
const pX1 = (L: LF) => L("หูฟังไร้สาย X1", "Wireless earbuds X1", "无线耳机 X1");
const pCable = (L: LF) => L("สายชาร์จ USB-C", "USB-C cable", "USB-C 数据线");
const flow = (L: LF) => [L("สร้างคำขอ", "Created", "创建"), L("อนุมัติ", "Approved", "批准"), L("สแกนออก", "Scanned out", "扫出"), L("ระหว่างทาง", "In transit", "运输中"), L("รับเข้า", "Received", "收货")];

// ── ชิ้นส่วนเฉพาะหน้าโอน ──
function Sn({ children, tone }: { children: ReactNode; tone?: "ok" | "bad" }) {
  return <code className={`px-1 py-0.5 rounded border font-mono text-[10px] ${tone === "ok" ? "bg-ok/10 border-ok/40 text-ok" : tone === "bad" ? "bg-danger/10 border-danger/40 text-danger" : "bg-surface border-line"}`}>{children}</code>;
}
function Cap({ children }: { children: ReactNode }) { return <p className="text-[10px] text-muted leading-snug">{children}</p>; }
function Hint({ tone, title, text }: { tone: "info" | "teal" | "ok" | "neutral"; title: string; text: string }) {
  const c = { info: "border-sky-300 bg-sky-50 text-sky-900", teal: "border-teal-300 bg-teal-50 text-teal-900", ok: "border-emerald-300 bg-emerald-50 text-emerald-900", neutral: "border-line bg-surface2 text-ink" }[tone];
  return <div className={`rounded-lg border px-2 py-1.5 ${c}`}><p className="font-bold text-[11px]">{title}</p><p className="text-[10.5px] leading-snug opacity-90">{text}</p></div>;
}
function Head({ L, status, tone, from, to }: { L: LF; status: string; tone: "ok" | "warn" | "danger" | "brand" | "muted" | "sky"; from?: string; to?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-brand font-semibold">{TF}</span>
      <span className="text-muted truncate flex-1">{from ?? brA(L)} → {to ?? brB(L)}</span>
      <Pill tone={tone}>{status}</Pill>
    </div>);
}
function Field({ label, children, hl }: { label: string; children: ReactNode; hl?: boolean }) {
  return <div className="min-w-0">{label ? <p className="text-[10px] text-muted mb-0.5">{label}</p> : null}<div className={`rounded-lg border px-2 py-1 bg-surface ${hl ? "border-brand ring-2 ring-brand/40" : "border-line"}`}>{children}</div></div>;
}
function Act({ children, tone = "brand", hl }: { children: ReactNode; tone?: "brand" | "ok" | "danger" | "warn" | "muted"; hl?: boolean }) {
  const c = { brand: "text-brand", ok: "text-ok", danger: "text-danger", warn: "text-amber-600", muted: "text-muted" }[tone];
  return <span className={`font-medium underline-offset-2 underline ${c} ${hl ? "ring-2 ring-brand rounded px-0.5 animate-pulse" : ""}`}>{children}</span>;
}
function Journey({ L, req, ship, recv }: { L: LF; req: number; ship: number; recv: number }) {
  const n = [{ l: L("ขอ", "Req", "请求"), v: req }, { l: L("ส่ง", "Ship", "发"), v: ship }, { l: L("รับ", "Recv", "收"), v: recv }];
  return (
    <div className="flex items-center gap-1">{n.map((x, i) => (
      <div key={i} className="flex items-center gap-1">
        <span className={`h-4 min-w-4 px-1 rounded-full grid place-items-center text-[9px] font-bold ${x.v > 0 ? (i === 2 ? "bg-ok text-white" : "bg-brand text-white") : "border border-line text-muted"}`}>{x.v}</span>
        <span className="text-[9px] text-muted">{x.l}</span>{i < 2 ? <span className="text-muted/50">›</span> : null}
      </div>))}</div>);
}
function Chip({ n, label, c }: { n: number; label: string; c: string }) { return <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${c}`}>{label} {n}</span>; }
function Tabs({ L, active }: { L: LF; active: 0 | 1 }) {
  return <div className="flex gap-3 border-b border-line text-[10.5px]">{[L("ภาพรวม", "Overview", "概览"), "Timeline"].map((t, i) => <span key={i} className={`pb-1 ${i === active ? "border-b-2 border-brand text-brand font-semibold" : "text-muted"}`}>{t}</span>)}</div>;
}

// ── 1. แถบกรองใบโอน + ปุ่มเปิดใบ ──
function Buckets() {
  const L = useL();
  const B = ({ t, n, red, hl, on }: { t: string; n?: number; red?: boolean; hl?: boolean; on?: boolean }) => (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] ${on ? "bg-brand text-white border-brand" : red ? "border-rose-400/60 text-rose-600 bg-rose-500/5" : n ? "border-teal-400/60 text-teal-700 bg-teal-500/5" : "border-line text-muted"} ${hl ? "ring-2 ring-brand ring-offset-1 animate-pulse" : ""}`}>
      {t}{n ? <b className={`min-w-4 h-4 px-1 grid place-items-center rounded-full text-[9px] text-white ${red ? "bg-rose-600" : on ? "bg-white/25" : "bg-teal-600"}`}>{n}</b> : null}
    </span>);
  return (
    <Frame title={L("โอนย้ายสินค้า", "Stock transfers", "商品调拨")}>
      <div className="flex flex-wrap gap-1">
        <B t={L("รอฉันทำ", "My queue", "待我处理")} n={2} hl />
        <B t={L("เกินเวลา", "Overdue", "逾期")} n={1} red />
        <B t={L("กำลังดำเนินการ", "Active", "进行中")} on />
        <B t={L("มีปัญหา", "Issues", "异常")} n={1} red />
        <B t={L("เสร็จแล้ว", "Done", "完成")} />
        <B t={L("ทั้งหมด", "All", "全部")} />
      </div>
      <div className="flex gap-1.5 justify-end"><Btn>{L("ขอสินค้าเข้า", "Request stock", "申请调入")}</Btn><Btn primary>+ {L("ขอโอน", "Request transfer", "申请调拨")}</Btn></div>
      <Cap>{L("ตัวเลขเขียว = ใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ · ตัวเลขแดง = ค้างเกินเวลา / มีผลต่างค้าง", "Green number = transfers whose current step is yours · red = overdue / open issues", "绿色数字 = 当前步骤由你负责的单 · 红色 = 逾期 / 有未结差异")}</Cap>
    </Frame>);
}

// ── 2. รายการใบโอนทุกสถานะ ──
function List() {
  const L = useL();
  const rows: { no: string; f: string; t: string; sn: string; st: string; tone: "ok" | "warn" | "danger" | "brand" | "muted" | "sky"; flag?: string; hl?: boolean }[] = [
    { no: TF, f: brA(L), t: brB(L), sn: "0/3", st: L("รออนุมัติ", "Pending approval", "待审批"), tone: "sky" },
    { no: "TF-261203-Q9M1", f: brB(L), t: brA(L), sn: "3/3", st: L("แพ็ค/สแกนออกแล้ว", "Packed", "已打包"), tone: "sky" },
    { no: "TF-261201-K2P8", f: brC(L), t: brA(L), sn: "3/3", st: L("ระหว่างทาง", "In transit", "运输中"), tone: "brand", flag: L("ค้าง 3 วัน", "3d overdue", "逾期3天"), hl: true },
    { no: "TF-261128-Z5D3", f: brA(L), t: brC(L), sn: "2/3", st: L("รับไม่ครบ", "Partial", "部分接收"), tone: "danger", flag: L("ผลต่างค้าง", "Open issue", "异常未结") },
    { no: "TF-261125-H1R6", f: brB(L), t: brC(L), sn: "2/3", st: L("ปิดรับโดยมีส่วนขาด", "Closed with shortage", "结单·有缺量"), tone: "warn" },
    { no: "TF-261120-M4T0", f: brC(L), t: brB(L), sn: "—", st: L("เสร็จสิ้น · รับครบ", "Completed · full", "已完成·齐"), tone: "ok" },
  ];
  return (
    <Frame title={L("รายการใบโอน", "Transfer list", "调拨单列表")}>
      <div className="grid grid-cols-[1fr_auto] text-[9.5px] text-muted px-2"><span>{L("เลขใบ · ต้นทาง → ปลายทาง", "No. · From → To", "单号 · 调出 → 调入")}</span><span>SN · {L("สถานะ", "Status", "状态")}</span></div>
      {rows.map((r) => (
        <Row key={r.no} hl={r.hl}>
          <div className="min-w-0 flex-1"><p className="font-mono text-[10px] text-brand">{r.no}</p><p className="text-[10px] text-muted truncate">{r.f} → {r.t}</p></div>
          <span className="text-[10px] text-muted tabular-nums">{r.sn}</span>
          <div className="flex flex-col items-end gap-0.5"><Pill tone={r.tone}>{r.st}</Pill>{r.flag ? <span className="text-[9px] font-bold text-rose-600 bg-rose-500/12 border border-rose-500/30 rounded-full px-1">{r.flag}</span> : null}</div>
        </Row>))}
      <Cap>{L("กดแถวเพื่อเปิดรายละเอียดด้านขวา", "Click a row to open its details on the right", "点击行在右侧打开详情")}</Cap>
    </Frame>);
}

// ── 3. ความหมายของสถานะ ──
function Statuses() {
  const L = useL();
  const xs: [string, "ok" | "warn" | "danger" | "brand" | "muted" | "sky", string][] = [
    [L("รออนุมัติ", "Pending approval", "待审批"), "sky", L("รอผู้อนุมัติของสาขาต้นทาง · ของถูกจองแล้ว", "Waiting for a source approver · stock reserved", "等调出方审批人 · 已预留")],
    [L("อนุมัติแล้ว", "Approved", "已批准"), "sky", L("ต้นทางต้องสแกน SN ออก · ยังยกเลิกได้", "Source must scan SNs out · can still cancel", "调出方需扫描出库 · 仍可取消")],
    [L("แพ็ค/สแกนออกแล้ว", "Packed", "已打包"), "sky", L("SN ถูกล็อก รอเรียกรถ/ส่งมอบ · ยกเลิกไม่ได้แล้ว", "SNs locked, waiting for handover · no cancel", "SN 已锁定，待交付 · 不可取消")],
    [L("ระหว่างทาง", "In transit", "运输中"), "brand", L("ของออกจากต้นทางแล้ว รอปลายทางรับเข้า", "Left the source, waiting for the destination", "已离开调出方，等调入方收货")],
    [L("รับไม่ครบ", "Partial", "部分接收"), "danger", L("รับบางส่วน · รับรอบต่อไปได้ หรือปิดรับส่วนขาด", "Partly received · receive more or close short", "部分收货 · 可继续收或缺量结单")],
    [L("เสร็จสิ้น · รับครบ", "Completed · full", "已完成·齐"), "ok", L("ทุก SN/จำนวนมาครบ", "Every SN/qty arrived", "全部到齐")],
    [L("ปิดรับโดยมีส่วนขาด", "Closed with shortage", "结单·有缺量"), "warn", L("ใบจบ แต่เคสของขาดยังต้องตาม", "Transfer closed, missing goods still tracked", "单已结，缺货仍需跟进")],
    [L("ปฏิเสธ / ยกเลิก", "Rejected / Cancelled", "已拒绝 / 已取消"), "muted", L("จบก่อนของออก · คืนยอดจองแล้ว", "Ended before shipping · reservation released", "出库前终止 · 预留已释放")],
  ];
  return (
    <Frame title={L("สถานะใบโอน หมายถึงอะไร", "What each status means", "各状态含义")}>
      {xs.map(([s, t, m]) => <div key={s} className="flex items-start gap-2"><span className="shrink-0 w-[118px]"><Pill tone={t}>{s}</Pill></span><span className="text-[10.5px] leading-snug">{m}</span></div>)}
    </Frame>);
}

// ── 4. ใครทำอะไร ──
function Roles() {
  const L = useL();
  const xs: [string, string, string][] = [
    ["📝", L("ผู้ขอ (ใครก็ได้ที่ล็อกอิน)", "Requester (anyone signed in)", "申请人（任何登录者）"), L("ขอสินค้าเข้า / ขอโอน", "Request stock / transfer", "申请调入 / 调拨")],
    ["✅", L("ผู้อนุมัติ — สายอนุมัติของสาขาต้นทาง (+สำรอง, เจ้าของ)", "Approver — source branch's approval line (+backup, owner)", "审批人 — 调出门店审批链（+备用、老板）"), L("อนุมัติ / ปฏิเสธ", "Approve / Reject", "批准 / 拒绝")],
    ["📦", L("สาขาต้นทาง", "Source branch", "调出门店"), L("สแกน SN ออก · เรียกรถ · ยืนยันส่งมอบ · ยกเลิกใบ · อัปเดตขนส่ง", "Scan out · call carrier · hand over · cancel · shipping updates", "扫描出库 · 叫车 · 确认交付 · 取消 · 更新物流")],
    ["🏬", L("สาขาปลายทาง", "Destination branch", "调入门店"), L("สแกน SN รับ · ยืนยันรับเข้า · แจ้งปัญหา · ปิดรับส่วนขาด · โอนกลับ", "Scan in · confirm receive · report issue · close short · reverse", "扫描入库 · 确认入库 · 报告问题 · 缺量结单 · 退回")],
    ["🛡️", L("หัวหน้า (สิทธิ์อนุมัติ)", "Supervisor (approve right)", "主管（审批权）"), L("ตัดสินผลต่าง · อนุมัติใบส่งคืน · ตรวจสภาพของคืน", "Decide discrepancies · approve returns · inspect returned goods", "裁定差异 · 批准退回单 · 检查退回货物")],
  ];
  return (
    <Frame title={L("ใครทำอะไรในใบโอน", "Who does what", "谁负责什么")}>
      {xs.map(([i, who, what]) => <Row key={who}><span className="text-sm">{i}</span><div className="min-w-0"><p className="font-semibold text-[10.5px]">{who}</p><p className="text-[10px] text-muted leading-snug">{what}</p></div></Row>)}
    </Frame>);
}

// ── 5. ฟอร์มขอสินค้าเข้าสาขา ──
function Request() {
  const L = useL();
  const src: [string, string, string, number, boolean][] = [
    [brB(L), L("กรุงเทพฯ", "Bangkok", "曼谷"), L("4.2 กม.", "4.2 km", "4.2 公里"), 3, true],
    [brC(L), L("นนทบุรี", "Nonthaburi", "暖武里"), L("18 กม.", "18 km", "18 公里"), 7, false],
  ];
  return (
    <Frame title={`${L("ขอสินค้าเข้าสาขา", "Request stock in", "申请调入")} · ${L("เข้าสาขา", "To", "调入")} ${brA(L)}`}>
      <Field label={L("สาขาของฉัน (ปลายทางที่รับเข้า)", "My branch (destination)", "我的门店（收货）")}>{brA(L)} ▾</Field>
      <Row><span className="h-6 w-6 rounded bg-surface2 grid place-items-center">🎧</span><div className="flex-1 min-w-0"><p className="font-semibold">{pX1(L)}</p><p className="font-mono text-[9.5px] text-muted">X1-BLK</p></div><span className="text-brand text-[10px]">{L("เปลี่ยน", "Change", "更换")}</span></Row>
      <Cap>{L("เลือกสาขาต้นทาง — เรียงตามใกล้ที่สุดที่มีของ", "Pick source — nearest with stock first", "选择调出门店（最近且有货）")}</Cap>
      {src.map(([b, prov, km, av, sel], i) => (
        <Row key={b} hl={sel}>
          <span className={`h-5 w-5 rounded-full grid place-items-center text-[9px] font-bold ${sel ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{i + 1}</span>
          <div className="flex-1 min-w-0"><p className="font-medium flex items-center gap-1">{b}{i === 0 ? <Pill tone="ok">{L("ใกล้สุด", "Nearest", "最近")}</Pill> : null}</p><p className="text-[9.5px] text-muted">{prov} · {km}</p></div>
          <div className="text-right"><p className="font-bold text-ok">{av}</p><p className="text-[9px] text-muted">{L("พร้อมโอน", "available", "可调")}</p></div>
        </Row>))}
      <div className="flex items-end gap-2"><Field label={L("จำนวนที่ขอ", "Quantity", "数量")}><span className="tabular-nums">2</span></Field><span className="text-[10px] text-muted pb-1">{L("สูงสุด", "max", "最多")} 3</span></div>
      <div className="flex justify-between pt-1 border-t border-line"><Btn>{L("ยกเลิก", "Cancel", "取消")}</Btn><Btn primary hl>{L("ส่งคำขอ → รอต้นทางอนุมัติ", "Send request", "发送申请")}</Btn></div>
    </Frame>);
}

// ── 6. ฟอร์มเปิดใบโอน (ขอโอน) ──
function NewTransfer() {
  const L = useL();
  return (
    <Frame title={`${L("ขอโอน", "Request transfer", "申请调拨")} · ${brA(L)} → ${brB(L)}`}>
      <div className="grid grid-cols-2 gap-1.5"><Field label={L("ต้นทาง", "From", "调出")}>{brA(L)} ▾</Field><Field label={L("ปลายทาง", "To", "调入")}>{brB(L)} ▾</Field></div>
      <Field label="">{<span className="text-muted">⌁ {L("พิมพ์ชื่อสินค้า / ยิงบาร์โค้ด / สแกน SN แล้ว Enter", "Type name / scan barcode / SN, then Enter", "输入名称/扫条码/SN 回车")}</span>}</Field>
      <Row><div className="flex-1 min-w-0"><p className="font-medium">{pX1(L)} <span className="text-brand">▮▯▮</span></p><p className="text-[9.5px] text-muted">{L("พร้อมโอนที่ต้นทาง", "available at source", "源店可调")} 5</p></div><Btn hl>⌁ {L("สแกน SN", "Scan SN", "扫码")} (2)</Btn></Row>
      <Row><div className="flex-1 min-w-0"><p className="font-medium">{pCable(L)}</p><p className="text-[9.5px] text-danger font-semibold">{L("พร้อมโอนที่ต้นทาง", "available at source", "源店可调")} 4 · {L("ขอเกิน!", "exceeds!", "超量!")}</p></div><span className="w-10 text-center rounded border border-danger/50 text-danger tabular-nums">6</span></Row>
      <Field label={L("เหตุผล / หมายเหตุ", "Reason / note", "原因/备注")}>{L("เติมสต๊อกสาขา ของหมดชั้น", "Restock — shelf empty", "门店补货，货架已空")}</Field>
      <div className="flex justify-between pt-1 border-t border-line"><Btn>{L("ยกเลิก", "Cancel", "取消")}</Btn><Btn primary>{L("ส่งคำขออนุมัติ", "Send for approval", "提交审批")}</Btn></div>
      <Cap>{L("“ขอเกิน!” = ต้นทางมีไม่พอ ระบบจะไม่ยอมสร้างใบ — ลดจำนวนหรือแยกขอจากสาขาอื่น", "“exceeds!” = not enough at source; the transfer won't be created — lower it or split", "「超量!」= 调出方不足，无法建单 — 减少数量或分开申请")}</Cap>
    </Frame>);
}

// ── 7. รายละเอียดใบโอน: แถบขั้น + ต้องทำอะไรต่อ + ผู้รับผิดชอบ + แถบปุ่ม ──
function Detail() {
  const L = useL();
  const st: [string, "done" | "cur" | "no", string][] = [
    [L("สร้างคำขอ", "Created", "创建"), "done", L("โดย พนักงาน 1 · 4 ธ.ค. 09:12", "by Staff 1 · Dec 4 09:12", "由 员工 1 · 12月4日 09:12")],
    [L("อนุมัติ", "Approved", "审批"), "done", L("โดย หัวหน้า A · 4 ธ.ค. 09:40", "by Supervisor A · Dec 4 09:40", "由 主管 A · 12月4日 09:40")],
    [L("สแกนออก (SN)", "Scan-out (SN)", "扫描出库"), "cur", `${L("รอ", "Waiting on", "待")}: ${L("ต้นทาง", "Source", "源店")} — ${brA(L)}`],
    [L("จัดส่ง", "Dispatch", "发货"), "no", L("ยังไม่ถึงขั้นนี้", "Not yet", "未到")],
    [L("รับเข้า (SN)", "Receive (SN)", "入库"), "no", L("ยังไม่ถึงขั้นนี้", "Not yet", "未到")],
  ];
  return (
    <Frame title={<Head L={L} status={L("อนุมัติแล้ว", "Approved", "已批准")} tone="sky" />}>
      <Tabs L={L} active={0} />
      <Steps items={flow(L)} current={2} />
      <Hint tone="teal" title={L("ขั้นที่ 2 · สแกนของออก (ต้นทาง)", "Step 2 · Scan out", "扫描出库")} text={L("กดปุ่ม “สแกน SN” ที่สินค้าแต่ละรายการให้ครบจำนวน แล้วกด “ยืนยันสแกนออก”", "Scan each item's SN in full, then Confirm scan-out", "逐件扫SN后确认")} />
      <div className="rounded-lg border border-line divide-y divide-line/60">
        <p className="text-[9.5px] text-muted px-2 pt-1">{L("ขั้นตอน & ผู้รับผิดชอบ", "Steps & ownership", "步骤与负责人")}</p>
        {st.map(([t, s, sub], i) => (
          <div key={i} className={`flex items-center gap-2 px-2 py-1 ${s === "cur" ? "bg-teal-500/5" : ""}`}>
            <span className={`h-4 w-4 rounded-full grid place-items-center text-[9px] ${s === "done" ? "bg-emerald-500/15 text-emerald-600" : s === "cur" ? "bg-teal-500/20 text-teal-700 ring-2 ring-teal-400/40" : "bg-surface2 text-muted"}`}>{s === "done" ? "✓" : i + 1}</span>
            <div className="flex-1 min-w-0"><p className="text-[10.5px] font-medium">{t}</p><p className={`text-[9.5px] truncate ${s === "cur" ? "text-teal-700" : "text-muted"}`}>{sub}</p></div>
            {s === "cur" ? <Pill tone="sky">{L("ต้องทำต่อ", "Action due", "下一步")}</Pill> : null}
          </div>))}
      </div>
      <div className="flex flex-wrap gap-1 pt-1 border-t border-line"><Btn>🖨 {L("พิมพ์ใบ CO", "Print CO", "打印CO")}</Btn><Btn>{L("แชร์ฟอร์ม", "Share", "分享")}</Btn><span className="flex-1" /><Btn>✕ {L("ยกเลิกใบ", "Cancel", "取消单")}</Btn><Btn primary hl>{L("ยืนยันสแกนออก", "Confirm scan-out", "确认出库")}</Btn></div>
    </Frame>);
}

// ── 8. อนุมัติ / ปฏิเสธ ──
function Approve() {
  const L = useL();
  return (
    <Frame title={<Head L={L} status={L("รออนุมัติ", "Pending approval", "待审批")} tone="sky" />}>
      <Steps items={flow(L)} current={1} />
      <Hint tone="info" title={L("ขั้นที่ 1 · รออนุมัติ (ต้นทาง)", "Step 1 · Approve", "待批准")} text={L("ตรวจรายการ แล้วกดปุ่ม “อนุมัติ” เพื่อเริ่มโอน — หรือ “ปฏิเสธ” ถ้าไม่ถูกต้อง", "Review items, then tap Approve to start — or Reject", "核对后点批准，不对则拒绝")} />
      <div className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-2 space-y-1">
        <p className="font-medium text-[10.5px]">🕒 {L("รออนุมัติ (สาขาต้นทาง)", "Pending approval (source)", "待审批")}</p>
        <p className="text-[9.5px] text-muted">{L("ผู้มีสิทธิ์อนุมัติ — สาขาต้นทาง + ผู้สำรอง", "Eligible approvers — source + backup", "可审批人 — 源店+备用")}</p>
        <div className="flex flex-wrap gap-1">
          <span className="px-1.5 py-0.5 rounded-full border border-brand/40 text-brand bg-brand/5 text-[10px]">{L("หัวหน้า A · ผู้จัดการสาขา", "Supervisor A · Manager", "主管 A · 店长")}</span>
          <span className="px-1.5 py-0.5 rounded-full border border-line text-muted text-[10px]">{L("เจ้าของ · เจ้าของ (สำรอง)", "Owner · Owner (backup)", "老板 · 老板（备）")}</span>
        </div>
        <Field label="">{L("ตรวจแล้ว ของพร้อมส่ง", "Checked, ready to ship", "已核对，可发货")}</Field>
      </div>
      <Row><span className="flex-1">{pX1(L)}</span><Journey L={L} req={3} ship={0} recv={0} /></Row>
      <div className="flex justify-end gap-1.5 pt-1 border-t border-line"><Btn>✕ {L("ปฏิเสธ", "Reject", "拒绝")}</Btn><Btn primary hl>✓ {L("อนุมัติ", "Approve", "批准")}</Btn></div>
      <Cap>{L("ไม่เห็นปุ่มอนุมัติ = คุณไม่ได้อยู่ในสายอนุมัติของใบนี้", "No Approve button = you're not in this transfer's approval line", "看不到批准按钮 = 你不在此单审批链中")}</Cap>
    </Frame>);
}

// ── 9. สแกน SN ออก ──
function ScanOut() {
  const L = useL();
  const sns = ["X1-482913", "X1-482914", "X1-482920"];
  return (
    <Frame title={<Head L={L} status={L("อนุมัติแล้ว", "Approved", "已批准")} tone="sky" />}>
      <Row><span className="flex-1 font-medium">{pX1(L)} <span className="font-mono text-[9.5px] text-muted">X1-BLK</span></span><Btn hl>⌁ {L("สแกน SN", "Scan SN", "扫码")} (3/3)</Btn></Row>
      <div className="rounded-lg border border-line bg-surface p-2 space-y-1">
        <p className="font-semibold text-[10.5px]">{L("สแกน Serial", "Scan serials", "扫描序列号")} <span className="text-muted font-normal">· {L("สแกนส่งออก", "Scan to ship", "扫描出库")} · {L("ต้องครบ", "need", "需")} 3</span></p>
        <Field label="">{<span className="text-muted">{L("ยิงบาร์โค้ด SN แล้วยิงต่อได้เลย", "Scan SN, then next…", "扫描 SN 后继续")}</span>}</Field>
        {sns.map((s) => <div key={s} className="flex items-center justify-between"><Sn tone="ok">{s}</Sn><span className="text-ok">✓ <span className="text-muted">🗑</span></span></div>)}
        <div className="flex justify-between"><Btn>{L("ยกเลิก", "Cancel", "取消")}</Btn><Btn primary>✓ {L("บันทึก", "Save", "保存")} (3/3)</Btn></div>
      </div>
      <div className="flex justify-end"><Btn primary hl>{L("ยืนยันสแกนออก", "Confirm scan-out", "确认出库")}</Btn></div>
      <Cap>{L("ปุ่มยืนยันกดได้เมื่อ SN ทุกรายการครบพอดี · ยังไม่ตัดสต๊อก — แค่ล็อก SN ที่จะส่ง", "Confirm works only when every item's SN count is exact · stock doesn't move yet — it just locks the SNs", "每项 SN 数量正好才可确认 · 尚未扣库存，只锁定要发的 SN")}</Cap>
    </Frame>);
}

// ── 10. เรียกรถ + ส่งมอบ ──
function Dispatch() {
  const L = useL();
  return (
    <Frame title={<Head L={L} status={L("แพ็ค/สแกนออกแล้ว", "Packed", "已打包")} tone="sky" />}>
      <Steps items={flow(L)} current={2} />
      <Hint tone="teal" title={L("ขั้นที่ 3 · ส่งมอบให้ขนส่ง (ต้นทาง)", "Step 3 · Hand over", "交付")} text={L("เลือกขนส่ง → เรียกรถ → เมื่อของออกจากคลัง กด “ยืนยันส่งมอบสินค้า”", "Pick carrier, then Confirm handover when goods leave", "选承运后确认交付")} />
      <div className="flex flex-wrap items-center gap-1 text-[10px]">
        <Btn>🕒 {L("เรียกรถ", "Call carrier", "叫车")}</Btn><span className="text-muted">→</span>
        <Pill tone="sky">{L("เรียกรถแล้ว", "Carrier called", "已叫车")}</Pill><Btn>🚚 {L("รถมารับแล้ว", "Carrier arrived", "车已到")}</Btn><span className="text-muted">→</span>
        <Pill tone="sky">{L("รถมารับแล้ว · รอส่งมอบ", "Arrived · to hand over", "车到·待交")}</Pill>
      </div>
      <div className="flex items-center gap-1.5 justify-end pt-1 border-t border-line"><span className="rounded-lg border border-line px-2 py-0.5">{L("ขนส่ง X", "Carrier X", "承运商 X")} ▾</span><Btn primary hl>🚚 {L("ยืนยันส่งมอบสินค้า", "Confirm handover", "确认交付")}</Btn></div>
      <Cap>{L("เรียกรถ/รถมารับยังไม่ตัดสต๊อก · ตัดตอน “ยืนยันส่งมอบ” เท่านั้น — กดเมื่อของขึ้นรถจริง", "Calling / arrival don't move stock · only “Confirm handover” does — press it when goods are really on the truck", "叫车/车到不扣库存 · 只有「确认交付」才扣 — 货真正上车再点")}</Cap>
    </Frame>);
}

// ── 11. ระหว่างทาง: สถานะขนส่ง ──
function InTransit() {
  const L = useL();
  const st = [L("เรียกรถแล้ว", "Pickup requested", "已叫车"), L("รถรับของแล้ว", "Picked up", "已取货"), L("กำลังจัดส่ง", "In delivery", "配送中"), L("ถึงปลายทาง", "Arrived", "已到达")];
  return (
    <Frame title={<Head L={L} status={L("ระหว่างทาง", "In transit", "运输中")} tone="brand" />}>
      <Steps items={flow(L)} current={3} />
      <div className="rounded-lg border border-line p-2 space-y-1.5">
        <p className="text-[10.5px] text-muted">🚚 {L("สถานะขนส่ง", "Shipping status", "物流状态")} · <b className="text-ink">{L("ขนส่ง X", "Carrier X", "承运商 X")}</b></p>
        <div className="flex flex-wrap items-center gap-1">{st.map((s, i) => <span key={s} className="flex items-center gap-1"><span className={`px-1.5 py-0.5 rounded-full border text-[10px] ${i === 1 ? "bg-brand text-white border-brand" : i < 1 ? "bg-brand/10 text-brand border-brand/30" : "border-line text-muted"}`}>{i <= 1 ? "✓ " : ""}{s}</span>{i < 3 ? <span className="text-muted/50">›</span> : null}</span>)}</div>
        <Btn hl>🚚 {L("อัปเดตเป็น “กำลังจัดส่ง”", "Mark “In delivery”", "更新为“配送中”")}</Btn>
      </div>
      <Hint tone="neutral" title={L("รอปลายทางรับเข้า", "Waiting for destination", "等待收货")} text={L(`ของกำลังไป ${brB(L)} — ฝั่งต้นทางไม่ต้องทำอะไร รอสาขาปลายทางตรวจรับ`, `Goods are on the way to ${brB(L)} — awaiting receipt`, `货物正运往 ${brB(L)} — 等待收货`)} />
    </Frame>);
}

// ── 12. สแกนรับเข้า: ตรง / ขาด / นอกใบโอน ──
function ReceiveScan() {
  const L = useL();
  return (
    <Frame title={`${L("สแกน Serial", "Scan serials", "扫描序列号")} · ${L("สแกนรับเข้า", "Scan to receive", "扫描入库")}`}>
      <p className="text-[10px] text-muted">{L("ต้นทางส่งมา", "Shipped by source", "调出方已发")}: <Sn>X1-482913</Sn> <Sn>X1-482914</Sn> <Sn>X1-482920</Sn></p>
      <div className="flex flex-wrap gap-1">
        <Pill tone="muted">{L("คาด", "Expected", "应收")} 3</Pill><Pill tone="sky">{L("พบจริง", "Scanned", "实收")} 3</Pill><Pill tone="ok">{L("ตรง", "Matched", "匹配")} 2</Pill>
        <Pill tone="warn">{L("ขาด", "Missing", "缺")} 1</Pill><Pill tone="danger">{L("นอกใบโอน", "Not in order", "不在单")} 1</Pill>
      </div>
      <Row><Sn tone="ok">X1-482913</Sn><span className="flex-1" /><span className="text-ok">✓</span></Row>
      <Row><Sn tone="ok">X1-482914</Sn><span className="flex-1" /><span className="text-ok">✓</span></Row>
      <Row hl><Sn tone="bad">X1-559001</Sn><span className="flex-1" /><Pill tone="danger">{L("นอกใบโอน", "not in order", "不在单")}</Pill></Row>
      <div className="rounded-lg bg-surface2 px-2 py-1 text-[10px] leading-snug">
        <p>{L("• SN นอกใบโอน 1 → รับไว้ที่ “พักตรวจ” (ขายไม่ได้) เปิดเคสพิสูจน์ที่มา", "• 1 not-in-order → quarantined, case opened", "• 1个不在单 → 暂扣，开案查来源")}</p>
        <p>{L("• SN ที่ส่งมาแต่ยังไม่พบ 1 (X1-482920) → คงค้าง “ติดตาม” (ไม่หายจากระบบ)", "• 1 missing (X1-482920) → kept for tracking", "• 1个缺 (X1-482920) → 跟踪")}</p>
      </div>
      <div className="flex justify-between"><Btn>{L("ยกเลิก", "Cancel", "取消")}</Btn><Btn primary hl>✓ {L("บันทึก", "Save", "保存")} (3/3)</Btn></div>
      <Cap>{L("ระบบไม่เอา SN เกินมาแทน SN ที่ขาด — ต้องขึ้น “ครบถูกต้อง ✓” เท่านั้นถึงตรงทั้งหมด", "An extra SN never replaces a missing one — only “All correct ✓” means a full match", "多出的 SN 不会顶替缺少的 — 只有「全部正确 ✓」才是完全一致")}</Cap>
    </Frame>);
}

// ── 13. รับเข้า (ปลายทาง) ──
function Receive() {
  const L = useL();
  return (
    <Frame title={<Head L={L} status={L("ระหว่างทาง", "In transit", "运输中")} tone="brand" />}>
      <Steps items={flow(L)} current={4} />
      <Hint tone="ok" title={L("ขั้นที่ 4 · รับของเข้าสาขา (ปลายทาง)", "Step 4 · Receive", "收货入库")} text={L("ตรวจของ → กด “สแกน SN/ใส่จำนวน” ที่แต่ละรายการ → กด “ยืนยันรับเข้า”", "Check goods → Scan/enter qty → Confirm receive", "核对→扫描/填数量→确认收货")} />
      <div className="rounded-lg border border-line p-1.5 space-y-1">
        <div className="flex items-center gap-2"><span className="flex-1 font-medium">{pX1(L)} <span className="text-brand">▮▯▮</span></span><Btn hl>⌁ {L("สแกน SN", "Scan SN", "扫码")} (3/3)</Btn></div>
        <Journey L={L} req={3} ship={3} recv={0} />
      </div>
      <div className="rounded-lg border border-line p-1.5 space-y-1">
        <p className="font-medium">{pCable(L)}</p>
        <Journey L={L} req={5} ship={5} recv={0} />
      </div>
      <div className="rounded-lg border-2 border-rose-300 bg-rose-50 text-rose-700 font-bold text-center py-1 text-[10.5px]">⚠ {L("แจ้งปัญหา: ไม่พบ/สูญหาย · ชำรุด · SN ไม่ตรง", "Report: missing / damaged / wrong SN", "报告：丢失/损坏/SN错")}</div>
      <div className="flex justify-end pt-1 border-t border-line"><Btn primary hl>📦 {L("ยืนยันรับเข้า", "Confirm receive", "确认入库")}</Btn></div>
    </Frame>);
}

// ── 14. แจ้งปัญหา ──
function Report() {
  const L = useL();
  const k = [L("ไม่พบ/สูญหาย", "Missing/lost", "丢失"), L("ชำรุด", "Damaged", "损坏"), L("SN ผิด", "Wrong SN", "SN错")];
  return (
    <Frame title={L("ผลต่างการรับ · แจ้งปัญหา", "Receipt discrepancy · report", "收货差异 · 报告")}>
      <div className="flex gap-1">{k.map((x, i) => <span key={x} className={`flex-1 text-center rounded-lg border py-0.5 text-[10px] font-medium ${i === 1 ? "border-rose-400 bg-rose-500/10 text-rose-600" : "border-line text-muted"}`}>{x}</span>)}</div>
      <Field label="">{pX1(L)} ▾</Field>
      <Field label="" hl><span className="font-mono">X1-482914</span> ▾</Field>
      <div className="flex gap-1.5 items-center"><span className="w-10 text-center rounded border border-line text-muted">1</span><span className="flex-1" /><Btn primary hl>⚠ {L("พักตรวจ (ขายไม่ได้)", "Quarantine", "暂扣")}</Btn><Btn>✕</Btn></div>
      <Cap>{L("ชำรุด / SN ผิด → เลือกจาก SN ที่รับเข้าแล้ว เครื่องนั้นย้ายไป “พักตรวจ” · ไม่พบ/สูญหาย → เลือกจาก SN ที่ส่งมาแต่ยังไม่พบ ปุ่มเป็น “แจ้งไม่พบ (ติดตาม)”", "Damaged / wrong SN → pick from received SNs; that unit moves to quarantine · Missing → pick from shipped-but-not-found SNs; button reads “Report missing”", "损坏/SN错 → 从已收 SN 中选，该台转入暂扣 · 丢失 → 从已发未到的 SN 中选，按钮为「报失」")}</Cap>
    </Frame>);
}

// ── 15. กล่องผลต่างการรับ (รายการเคส) ──
function DiscCases() {
  const L = useL();
  return (
    <Frame title={<span className="flex items-center gap-2 flex-1">{L("ผลต่างการรับ", "Receipt discrepancy", "收货差异")}<span className="flex-1" /><Pill tone="warn">{L("ยังไม่ปิด 3", "3 open", "未结3")}</Pill></span>}>
      <p className="text-[10.5px] flex justify-between"><span>{pX1(L)}</span><span className="text-rose-600 font-medium">{L("ส่ง", "ship", "发")} 3 · {L("รับ", "recv", "收")} 2 · {L("ขาด", "short", "缺")} 1</span></p>
      <p className="text-[9.5px] text-muted border-t border-teal-500/20 pt-1">{L("สถานะผลต่าง (แยกจากสถานะใบโอน)", "Discrepancy status (separate from transfer)", "差异状态")}</p>
      <Row hl>
        <div className="flex-1 min-w-0 text-[10px]"><b>{L("นอกใบโอน", "Not in order", "不在单")}</b> · × 1 <Sn>X1-559001</Sn><p className="text-muted">{L("ที่มา", "origin", "来源")}: {L("อยู่ในสต๊อก", "in stock", "在库")} ({brC(L)})</p></div>
        <div className="flex flex-col items-end gap-0.5 text-[10px]"><Pill tone="sky">{L("รอตรวจสอบ", "Reviewing", "待核")}</Pill><span className="flex gap-1.5"><Act>{L("ส่งคืนต้นทาง", "Return", "退回")}</Act><Act tone="ok">{L("ยอมรับที่ปลายทาง", "Accept here", "此处接收")}</Act></span></div>
      </Row>
      <Row>
        <div className="flex-1 min-w-0 text-[10px]"><b>{L("ขาด (SN ไม่มา)", "Missing SN", "缺SN")}</b> · × 1 <Sn>X1-482920</Sn></div>
        <div className="flex flex-col items-end gap-0.5 text-[10px]"><Pill tone="sky">{L("รอตรวจสอบ", "Reviewing", "待核")}</Pill><span className="flex gap-1.5"><Act>{L("ส่งทดแทน", "Send replacement", "补发")}</Act><Act tone="ok">{L("พบที่ต้นทาง", "Found at source", "源门店找到")}</Act><Act tone="danger">{L("ยืนยันสูญหาย", "Confirm lost", "确认丢失")}</Act></span></div>
      </Row>
      <Row>
        <div className="flex-1 min-w-0 text-[10px]"><b>{L("ชำรุด", "Damaged", "损坏")}</b> · × 1 <Sn>X1-482914</Sn></div>
        <div className="flex flex-col items-end gap-0.5 text-[10px]"><Pill tone="warn">{L("รออนุมัติปิด", "Pending approval", "待批")}</Pill><span className="flex gap-1.5"><Act tone="ok">{L("ปล่อยขายหลังตรวจ", "Release to sale", "放行")}</Act><Act tone="danger">{L("อนุมัติตัดจำหน่าย", "Approve write-off", "批准报废")}</Act></span></div>
      </Row>
      <Cap>{L("รอตรวจสอบ → กำลังส่งคืน / รออนุมัติปิด → แก้ไขแล้ว · ปุ่มตัดสินขั้นสุดท้าย (ยอมรับ/พบ/สูญหาย/ปล่อยขาย/ตัดจำหน่าย) เป็นของหัวหน้า — คนอื่นเห็น “ขออนุมัติปิด/ส่งอนุมัติ” แทน", "Reviewing → Returning / Pending approval → Resolved · final decisions belong to supervisors — others see “Request close” instead", "待核 → 退回中 / 待批 → 已处理 · 最终裁定由主管做 — 其他人只看到「送审」")}</Cap>
    </Frame>);
}

// ── 16. ปิดรับ (ยอมรับส่วนขาด) ──
function CloseShort() {
  const L = useL();
  return (
    <Frame title={<Head L={L} status={L("รับไม่ครบ", "Partial", "部分接收")} tone="danger" />}>
      <Steps items={flow(L)} current={4} />
      <div className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-2 space-y-1.5">
        <p className="font-medium text-[10.5px]">⚠ {L("ผลต่างการรับ", "Receipt discrepancy", "收货差异")}</p>
        <p className="text-[10.5px] flex justify-between"><span>{pX1(L)}</span><span className="text-rose-600 font-medium">{L("ส่ง", "ship", "发")} 3 · {L("รับ", "recv", "收")} 2 · {L("ขาด", "short", "缺")} 1</span></p>
        <Cap>{L("“รับไม่ครบ” ไม่เท่ากับ “ของหาย” — อาจส่งแยกกล่อง ควรติดตามก่อนปิด", "“Partial” ≠ “lost” — it may come in another box; track before closing", "「部分」≠「丢失」— 可能分箱寄出，结单前先跟进")}</Cap>
        <div className="text-center"><Btn hl>⚠ {L("ปิดรับ (ยอมรับส่วนขาด + บันทึกผลต่าง)", "Close with shortage", "结单·接受缺量")}</Btn></div>
      </div>
      <div className="rounded-lg border border-line p-1.5"><p className="text-[9.5px] text-muted">{L("รอบรับเข้า", "Receipt rounds", "收货记录")} (1)</p><p className="text-[10.5px]">① {L("รอบที่ 1 · 2 ชิ้น", "Round 1 · 2 pcs", "第 1 次 · 2 件")} <span className="text-muted">· {L("โดย พนักงาน 3", "by Staff 3", "由 员工 3")}</span></p></div>
      <Cap>{L("กดแล้ว: ใบเป็น “ปิดรับโดยมีส่วนขาด” + เปิดเคส “ขาด” ราย SN — ยอดส่วนขาดยังไม่ถูกตัด จนหัวหน้าตัดสินเคส", "After: transfer becomes “Closed with shortage” + a “Missing” case per SN — the shortfall isn't written off until a supervisor decides", "之后：单变为「结单·有缺量」并按 SN 开「缺」案 — 主管裁定前缺量不核销")}</Cap>
    </Frame>);
}

// ── 17. ใบส่งคืน: อนุมัติแล้ว → สแกน + ขนส่ง + ยืนยันส่งคืน ──
const retSteps = (L: LF) => [L("ร่าง", "Draft", "草稿"), L("รออนุมัติ", "Approve", "待批"), L("อนุมัติ", "Approved", "已批"), L("ส่งคืน", "Ship", "退回"), L("รับคืน", "Receive", "收回"), L("ปิดงาน", "Closed", "结案")];
function ReturnShip() {
  const L = useL();
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-2.5 space-y-1.5 text-[11.5px]">
      <div className="flex items-center gap-1.5 flex-wrap"><b className="font-mono">↺ {RT}</b><Pill tone="muted">{L("ส่งคืนต้นทาง", "Return to source", "退回")}</Pill><span className="flex-1" /><Pill tone="sky">{L("อนุมัติ · รอจัดส่ง", "Approved", "已批")}</Pill></div>
      <Steps items={retSteps(L)} current={2} />
      <div className="rounded-lg bg-white/70 border border-rose-200 px-2 py-1 text-[10.5px] text-rose-900">↳ {L("เลือกขนส่ง + เลขติดตาม แล้วกด “ยืนยันส่งคืน” (ของออกจากสาขา)", "Pick carrier + tracking, then Confirm return", "选承运后确认")}</div>
      <p className="text-[10px] text-muted">{pX1(L)} × 1 <Sn tone="ok">X1-559001</Sn> · “{L("แพ็คผิดเครื่อง", "Wrong unit packed", "装错设备")}”</p>
      <div className="flex flex-wrap items-center gap-1">
        <span className="h-6 px-2 rounded-lg border border-ok/50 text-ok bg-ok/5 text-[10.5px] inline-flex items-center">⌁ {L("สแกน SN", "Scan SN", "扫码")} (1/1)</span>
        <span className="h-6 px-2 rounded-lg border border-line text-[10.5px] inline-flex items-center">{L("ขนส่ง X", "Carrier X", "承运商 X")} ▾</span>
        <span className="h-6 px-2 rounded-lg border border-line font-mono text-[10px] inline-flex items-center">TH0123456789</span>
        <Btn primary hl>🚚 {L("ยืนยันส่งคืน", "Confirm return", "确认退回")}</Btn><Btn>{L("ยกเลิก", "Cancel", "取消")}</Btn>
      </div>
      <Cap>{L("ก่อนถึงขั้นนี้: ปลายทาง “ส่งคำขอตรวจ” → หัวหน้า “อนุมัติ” · สินค้ามี SN ต้องสแกนให้ครบ ปุ่มยืนยันถึงจะกดได้", "Before this: destination “Request approval” → supervisor “Approve” · serial items must be fully scanned before confirming", "此前：调入方「送审」→ 主管「批准」· 有 SN 商品须扫满才能确认")}</Cap>
    </div>);
}

// ── 18. ใบส่งคืน: ต้นทางรับคืน → ตรวจสภาพ → ปิดงาน ──
function ReturnClose() {
  const L = useL();
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-2.5 space-y-1.5 text-[11.5px]">
      <div className="flex items-center gap-1.5 flex-wrap"><b className="font-mono">↺ {RT}</b><Pill tone="muted">{L("ส่งคืนต้นทาง", "Return to source", "退回")}</Pill><span className="flex-1" /><Pill tone="ok">{L("รับคืนครบ", "Received", "已收回")}</Pill></div>
      <Steps items={retSteps(L)} current={4} />
      <div className="rounded-lg bg-white/70 border border-rose-200 px-2 py-1 text-[10.5px] text-rose-900">↳ {L("ตรวจสภาพแล้วเลือก: ปล่อยขาย / ส่งซ่อม / ตัดจำหน่าย", "Inspect then release / repair / dispose", "检后处理：放行/维修/报废")}</div>
      <p className="text-[10px] text-muted">{pX1(L)} × 1 · {L("รับคืน", "recv", "收")} 1/1 <Sn tone="ok">X1-559001</Sn></p>
      <div className="flex flex-wrap items-center gap-1"><span className="text-[10px] text-muted">{L("ตรวจสภาพ", "Inspect", "检查")} (1/1):</span><Btn hl>{L("ปล่อยขาย", "Release", "放行")}</Btn><Btn>{L("ส่งซ่อม", "Repair", "维修")}</Btn><Btn>{L("ตัดจำหน่าย", "Dispose", "报废")}</Btn></div>
      <Cap>{L("ต้นทางสแกน SN รับคืน (หรือ “ยืนยันรับคืน (ไม่มี SN)”) → ของเข้า “พักตรวจ” ไม่ขายอัตโนมัติ · ปล่อยขาย = กลับเข้าพร้อมขาย · ส่งซ่อม = คงพักตรวจ · ตัดจำหน่าย = ตัดออกจากสต๊อก", "Source scans SNs back (or “Receive non-serial”) → goods go to quarantine, never auto-sellable · Release = back to sellable · Repair = stays quarantined · Dispose = written off", "调出方扫描收回（或「收回(无SN)」）→ 进入暂扣，不自动可售 · 放行 = 回到可售 · 维修 = 仍暂扣 · 报废 = 核销")}</Cap>
    </div>);
}

// ── 19. มอนิเตอร์สต๊อก ──
function StockMonitor() {
  const L = useL();
  return (
    <Frame title={<span className="flex items-center gap-1 flex-1">{L("มอนิเตอร์สต๊อก — ของอยู่ไหนตอนนี้", "Stock monitor — where is it now", "库存位置")}</span>}>
      <Pill tone="sky">{L("กำลังส่งออก (On the Way Out) · ออกจากคลังต้นทางแล้ว ยังไม่ถึงปลายทาง", "On the Way Out · left source, not yet received", "在途出库")}</Pill>
      <p className="font-medium text-[10.5px]">{pX1(L)}</p>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg border border-line bg-surface p-1.5"><p className="text-[9.5px] text-muted mb-1">⌂ {L("ต้นทาง", "Source", "源")} · {brA(L)}</p><div className="flex flex-wrap gap-1"><Chip n={2} label={L("พร้อมขาย", "avail", "可售")} c="bg-emerald-100 text-emerald-700" /><Chip n={3} label={L("จองส่ง", "reserved", "预留")} c="bg-sky-100 text-sky-700" /><Chip n={3} label={L("กำลังส่งออก", "in-transit", "在途")} c="bg-indigo-100 text-indigo-700" /></div></div>
        <div className="rounded-lg border border-line bg-surface p-1.5"><p className="text-[9.5px] text-muted mb-1">⌖ {L("ปลายทาง", "Dest", "目的")} · {brB(L)}</p><div className="flex flex-wrap gap-1"><Chip n={1} label={L("พร้อมขาย", "avail", "可售")} c="bg-emerald-100 text-emerald-700" /><Chip n={0} label={L("พักตรวจ", "quarantine", "暂扣")} c="bg-rose-100 text-rose-700" /></div></div>
      </div>
      <Cap>{L("พร้อมขาย=ขายได้ · จองส่ง=กันไว้รอส่ง · กำลังส่งออก=ออกจากต้นทางยังไม่ถึงปลายทาง · พักตรวจ=ชำรุด/รอตรวจ ขายไม่ได้ · กำลังส่งคืน=อยู่ระหว่างคืนต้นทาง", "avail=sellable · reserved=held · in-transit=left source · quarantine=held for inspection · returning=being returned", "可售=可卖 · 预留=已锁定 · 在途=已离开来源 · 暂扣=待检不可售 · 退回=退回中")}</Cap>
    </Frame>);
}

// ── 20. สต๊อกขยับตามขั้น (ตัวอย่าง: ต้นทางมี 5 ส่ง 3) ──
function StockFlow() {
  const L = useL();
  const rows: [string, number, number, number, number, number, boolean?][] = [
    [L("เริ่มต้น", "Start", "开始"), 5, 5, 0, 0, 0],
    [L("สร้างใบ / ส่งคำขอ", "Create / request", "建单 / 申请"), 5, 2, 3, 0, 0, true],
    [L("อนุมัติ · ยืนยันสแกนออก", "Approve · scan-out", "批准 · 确认出库"), 5, 2, 3, 0, 0],
    [L("ยืนยันส่งมอบ", "Confirm handover", "确认交付"), 2, 2, 3, 3, 0, true],
    [L("ยืนยันรับเข้า (ตรง 3)", "Confirm receive (3 match)", "确认入库（匹配3）"), 2, 2, 0, 0, 3, true],
  ];
  const H = ({ children }: { children: ReactNode }) => <span className="text-[9px] text-muted text-center leading-tight">{children}</span>;
  return (
    <Frame title={L("สต๊อกขยับตามขั้น (ต้นทางมี 5 ส่ง 3)", "How stock moves (source has 5, sends 3)", "库存如何变化（调出方 5 件，调 3 件）")}>
      <div className="grid grid-cols-[1.6fr_repeat(5,1fr)] gap-x-1 gap-y-1 items-center">
        <span /><H>{L("บนชั้น ต้นทาง", "On hand (src)", "调出方在库")}</H><H>{L("พร้อมขาย ต้นทาง", "Avail (src)", "调出方可售")}</H><H>{L("จองส่ง", "Reserved", "预留")}</H><H>{L("กำลังส่งออก", "Outbound", "出库在途")}</H><H>{L("พร้อมขาย ปลายทาง", "Avail (dest)", "调入方可售")}</H>
        {rows.map(([s, ...n]) => [
          <span key={s} className={`text-[10px] ${n[5] ? "font-semibold text-brand" : ""}`}>{s}</span>,
          ...n.slice(0, 5).map((v, i) => <span key={s + i} className={`text-center tabular-nums rounded ${n[5] ? "bg-brand/[0.07]" : ""} ${i === 1 ? "text-ok font-semibold" : ""}`}>{v as number}</span>),
        ])}
      </div>
      <Cap>{L("ปฏิเสธ/ยกเลิก (ก่อนสแกนออก) = คืนยอดจองทันที พร้อมขายกลับเป็น 5 · SN นอกใบโอนเข้าปลายทางเป็น “พักตรวจ” ไม่นับพร้อมขาย", "Reject/cancel (before scan-out) releases the hold — avail back to 5 · a not-in-order SN lands at the destination as quarantine, not sellable", "拒绝/取消（出库前）立即释放预留，可售回到 5 · 不在单 SN 进入调入方暂扣，不计可售")}</Cap>
    </Frame>);
}

// ── 21. Timeline ──
function Timeline() {
  const L = useL();
  const ev: [string, string, string][] = [
    [L("รออนุมัติ", "Pending approval", "待审批"), "bg-teal-500", L("4 ธ.ค. 09:12 · พนักงาน 1", "Dec 4 09:12 · Staff 1", "12月4日 09:12 · 员工 1")],
    [L("อนุมัติแล้ว", "Approved", "已批准"), "bg-sky-500", L("4 ธ.ค. 09:40 · หัวหน้า A", "Dec 4 09:40 · Supervisor A", "12月4日 09:40 · 主管 A")],
    [L("แพ็ค/สแกนออกแล้ว", "Packed", "已打包"), "bg-sky-500", L("4 ธ.ค. 10:05 · พนักงาน 2", "Dec 4 10:05 · Staff 2", "12月4日 10:05 · 员工 2")],
    [L("ระหว่างทาง", "In transit", "运输中"), "bg-brand", L("4 ธ.ค. 11:20 · พนักงาน 2", "Dec 4 11:20 · Staff 2", "12月4日 11:20 · 员工 2")],
    [L("รับไม่ครบ", "Partial", "部分接收"), "bg-danger", L("5 ธ.ค. 14:02 · พนักงาน 3", "Dec 5 14:02 · Staff 3", "12月5日 14:02 · 员工 3")],
  ];
  return (
    <Frame title={<span className="font-mono text-brand">{TF}</span>}>
      <Tabs L={L} active={1} />
      <ol className="relative border-l border-line ml-2 space-y-1.5 py-1">{ev.map(([t, c, s]) => (
        <li key={s} className="ml-3"><span className={`absolute -left-[5px] mt-1 h-2.5 w-2.5 rounded-full ${c}`} /><p className="text-[10.5px] font-medium">{t}</p><p className="text-[9.5px] text-muted">{s}</p></li>))}</ol>
      <Cap>{L("ทุกการกด (อนุมัติ สแกน ส่ง รับ ตัดสินผลต่าง) ถูกบันทึกพร้อมชื่อและเวลา", "Every action (approve, scan, ship, receive, decisions) is logged with name and time", "每个操作（审批、扫描、发货、收货、裁定）都记录姓名和时间")}</Cap>
    </Frame>);
}

// ── 22. ยกเลิก / ปฏิเสธ / โอนกลับ ──
function Cancel() {
  const L = useL();
  const xs: [string, string, string, boolean?][] = [
    [L("รออนุมัติ", "Pending approval", "待审批"), L("ปฏิเสธ", "Reject", "拒绝"), L("ผู้อนุมัติ · คืนจอง", "Approver · releases hold", "审批人 · 释放预留")],
    [L("อนุมัติแล้ว (ยังไม่สแกนออก)", "Approved (not scanned out)", "已批准（未出库）"), L("ยกเลิกใบ", "Cancel", "取消单"), L("ต้นทาง · คืนจอง", "Source · releases hold", "调出方 · 释放预留")],
    [L("แพ็ค / ระหว่างทาง", "Packed / in transit", "已打包 / 运输中"), "—", L("ยกเลิกไม่ได้ — ปลายทางรับเข้าก่อน", "Can't cancel — destination receives first", "不可取消 — 先由调入方收货")],
    [L("รับแล้ว / รับไม่ครบ", "Received / partial", "已收 / 部分"), L("โอนกลับ", "Reverse", "退回"), L("ปลายทาง · สร้างใบใหม่ ปลายทาง → ต้นทาง", "Destination · new transfer back", "调入方 · 新建反向单"), true],
  ];
  return (
    <Frame title={L("ย้อนกลับได้แค่ไหน ขึ้นกับขั้น", "How far you can undo", "能撤回多少取决于阶段")}>
      {xs.map(([st, btn, who, hl]) => (
        <Row key={st} hl={hl}><span className="w-[38%] text-[10px] font-medium">{st}</span>{btn === "—" ? <span className="text-muted w-16 text-center">—</span> : <Btn hl={hl}>{btn}</Btn>}<span className="flex-1 text-[9.5px] text-muted leading-snug">{who}</span></Row>))}
      <div className="rounded-lg bg-danger/8 border border-danger/25 text-danger px-2 py-1 text-[10.5px]">⦸ {L("การโอนถูกยกเลิก — คืนของจองแล้ว", "Transfer cancelled — reservation released", "已取消 — 已释放预留")}</div>
      <Cap>{L("มีปัญหาแค่บางเครื่อง ใช้ “แจ้งปัญหา → ส่งคืนต้นทาง” (ใบส่งคืน) ดีกว่าโอนกลับทั้งใบ", "Only a few bad units? Use “Report → Return to source” (return doc) instead of reversing everything", "只有少数问题设备？用「报告 → 退回调出方」（退回单），不要整单退回")}</Cap>
    </Frame>);
}

export const TRANSFER_DEMOS: Record<string, ComponentType> = {
  "tf-buckets": Buckets,
  "tf-list": List,
  "tf-statuses": Statuses,
  "tf-roles": Roles,
  "tf-request": Request,
  "tf-new": NewTransfer,
  "tf-detail": Detail,
  "tf-approve": Approve,
  "tf-scan-out": ScanOut,
  "tf-dispatch": Dispatch,
  "tf-in-transit": InTransit,
  "tf-receive-scan": ReceiveScan,
  "tf-receive": Receive,
  "tf-report": Report,
  "tf-disc": DiscCases,
  "tf-close-short": CloseShort,
  "tf-return": ReturnShip,
  "tf-return-close": ReturnClose,
  "tf-stock-monitor": StockMonitor,
  "tf-stock-flow": StockFlow,
  "tf-timeline": Timeline,
  "tf-cancel": Cancel,
};
