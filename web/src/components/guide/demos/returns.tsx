"use client";
// ตัวอย่างหน้าจอ (ข้อมูลสมมติ) สำหรับคู่มือ "คืน / เปลี่ยนสินค้า" (หน้าร้าน) และรายงานหลังบ้าน — ใช้เมื่อยังไม่มีรายการจริง
import type { ComponentType } from "react";
import type { T3 } from "@/lib/guide/types";
import { Frame, Pill, Btn, Row, useTx } from "./kit";

function X({ t }: { t: T3 }) { const tx = useTx(); return <>{tx(t)}</>; }

function Requests() {
  return (
    <Frame title={<X t={["ต้องดำเนินการ", "Needs action", "待处理"]} />}>
      <Row><span className="font-mono">RT-261210-A1B2C</span><span className="flex-1 truncate text-muted">X40 ×1</span><Pill tone="warn"><X t={["รออนุมัติ", "Pending", "待审批"]} /></Pill></Row>
      <div className="flex gap-1"><Btn primary hl><X t={["อนุมัติ", "Approve", "批准"]} /></Btn><Btn><X t={["ปฏิเสธ", "Reject", "拒绝"]} /></Btn></div>
      <Row><span className="font-mono">RT-261209-9F3E1</span><span className="flex-1 truncate text-muted">X40 → X40 (SN-0099)</span><Pill tone="sky"><X t={["รอขายของใหม่", "Awaiting sale", "待售新品"]} /></Pill></Row>
      <div className="flex gap-1"><Btn primary><X t={["ขายของใหม่ต่อ", "Sell replacement", "结算新品"]} /></Btn><Btn><X t={["คืนเงินแทน", "Refund instead", "改退款"]} /></Btn></div>
    </Frame>);
}
function Exchange() {
  return (
    <Frame title={<X t={["เปลี่ยนสินค้า", "Exchange", "换货"]} />}>
      <Btn hl>↻ <X t={["ตัวใหม่รุ่นเดิม", "Same model, new unit", "同型号新品"]} />: X40 (SN-0042)</Btn>
      <Row hl><span className="text-muted">▦</span><span className="flex-1 text-muted"><X t={["สแกน SN ตัวใหม่", "Scan the new SN", "扫描新SN"]} /></span></Row>
      <Row><span className="flex-1">X40 · SN-0099 <span className="text-muted">(<X t={["แทน", "replaces", "替换"]} /> SN-0042)</span></span><Pill tone="ok"><X t={["ขายได้", "Available", "可售"]} /></Pill></Row>
      <Row><span className="flex-1">X50 · SN-1201</span><Pill tone="danger"><X t={["SN อยู่สาขาอื่น", "SN at another branch", "在其他门店"]} /></Pill></Row>
      <div className="flex justify-between font-semibold"><X t={["ลูกค้าจ่ายเพิ่ม", "Customer pays", "顾客补付"]} /><span className="text-coral">฿500</span></div>
    </Frame>);
}
function Done() {
  return (
    <Frame title={<X t={["ผลลัพธ์", "Result", "结果"]} />}>
      <div className="text-center space-y-1"><span className="inline-grid place-items-center h-8 w-8 rounded-full bg-ok/15 text-ok">✓</span>
        <p className="font-semibold"><X t={["อนุมัติแล้ว", "Approved", "已批准"]} /></p><p className="text-muted font-mono">RT-261210-A1B2C</p></div>
      <p className="text-[10.5px]"><X t={["ขายของใหม่ที่หน้าขาย — เครดิตจากการคืน ฿2,970 ใส่ให้แล้ว", "Sell the replacement — return credit ฿2,970 applied", "去销售页结算新品 — 已抵扣 ฿2,970"]} /></p>
      <Btn primary hl>🛒 <X t={["ไปขายของใหม่ · รับส่วนต่าง", "Sell replacement · settle difference", "去结算新品"]} /></Btn>
    </Frame>);
}
function Banner() {
  return (
    <Frame title={<X t={["ตะกร้า", "Cart", "购物车"]} />}>
      <div className="rounded-lg border border-brand/40 bg-brand/10 px-2 py-1.5 space-y-0.5">
        <p className="font-semibold text-brand">↻ <X t={["กำลังขายสินค้าที่เปลี่ยนให้ลูกค้า", "Selling an exchange replacement", "正在销售换货商品"]} /></p>
        <p className="text-muted">RT-261210-A1B2C · <X t={["เครดิต", "credit", "抵扣"]} /> ฿2,970</p>
        <p className="font-medium"><X t={["ลูกค้าจ่ายเพิ่ม ฿500", "Customer pays ฿500", "顾客补付 ฿500"]} /></p>
      </div>
      <Row><span className="flex-1">X40 · SN-0099</span><span>฿3,470</span></Row>
      <Row hl><span className="flex-1"><X t={["เครดิตจากการคืน", "Return credit", "退货抵扣"]} /> RT-…</span><span>−฿2,970</span></Row>
    </Frame>);
}

// สินค้ารอผูก SKU (หลังบ้าน /admin/pending-sku)
function PendingSku() {
  return (
    <Frame title={<X t={["สินค้ารอผูก SKU", "Items awaiting SKU", "待绑定 SKU"]} />}>
      <Row hl><span className="h-6 w-6 rounded bg-surface2 grid place-items-center">📦</span><span className="flex-1 truncate">Dreame X50 Ultra (สีดำ) <span className="text-muted">· Dreame</span></span><span className="tnum">1 × ฿39,990</span><Pill tone="warn"><X t={["รอผูก SKU", "Awaiting SKU", "待绑定"]} /></Pill></Row>
      <Row><span className="h-6 w-6 rounded bg-surface2 grid place-items-center">📦</span><span className="flex-1 truncate">Mova P10 Pro</span><span className="tnum">2 × ฿4,990</span><Pill tone="sky"><X t={["ผูกแล้ว", "Mapped", "已绑定"]} /> · MV-P10P</Pill></Row>
      <div className="rounded-lg border border-line bg-surface p-2 space-y-1">
        <p className="font-semibold"><X t={["ผูกกับสินค้าจริง", "Map to a real product", "绑定真实商品"]} /></p>
        <Row><span className="text-muted">🔍</span><span className="flex-1">X50 Ultra</span></Row>
        <Row hl><span className="flex-1">DRM-X50U-BLK · Dreame X50 Ultra Black</span><span className="text-ok">✓</span></Row>
        <div className="flex justify-end"><Btn primary hl>🔗 <X t={["ผูก SKU", "Map SKU", "绑定 SKU"]} /></Btn></div>
      </div>
    </Frame>);
}

export const RETURN_DEMOS: Record<string, ComponentType> = {
  "pending-sku": PendingSku,
  "pos-returns-requests": Requests,
  "pos-returns-exchange": Exchange,
  "pos-returns-done": Done,
  "pos-returns-banner": Banner,
};
