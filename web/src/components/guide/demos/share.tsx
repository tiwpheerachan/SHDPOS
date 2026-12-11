"use client";
// ตัวอย่างหน้าจอ (ข้อมูลสมมติ) สำหรับคู่มือ "แชร์รายงาน/มุมมอง" — ใช้เมื่อยังไม่มีมุมมองที่บันทึกไว้ (โหมดพาทำบันทึกมุมมองจริงไม่ได้)
import type { ComponentType } from "react";
import type { T3 } from "@/lib/guide/types";
import { Frame, Pill, Btn, Row, useTx } from "./kit";

function X({ t }: { t: T3 }) { const tx = useTx(); return <>{tx(t)}</>; }
function Tabs({ on }: { on: 0 | 1 | 2 }) {
  const items: T3[] = [["ใครเห็นได้", "Who can see", "可见人员"], ["ลิงก์สาธารณะ", "Public links", "公开链接"], ["ประวัติการแชร์", "Share history", "分享记录"]];
  return <div className="flex gap-1 border-b border-line pb-1">{items.map((t, i) => <span key={i} className={`px-1.5 py-0.5 rounded-md text-[10.5px] ${i === on ? "bg-brand/10 text-brand font-semibold ring-2 ring-brand/40" : "text-muted"}`}><X t={t} /></span>)}</div>;
}
function ViewMenu() {
  return (
    <Frame title={<X t={["มุมมองตารางยอดขาย", "Sales table views", "销售表视图"]} />}>
      <div className="flex gap-1"><Pill><X t={["ตารางหลัก", "Main table", "主表"]} /></Pill><Pill tone="brand"><X t={["บิลรอตรวจ", "Bills to check", "待查单据"]} /> ⋯</Pill><Pill>+</Pill></div>
      <div className="rounded-lg border border-line bg-surface p-1.5 space-y-1 w-48">
        <Row><X t={["เปลี่ยนชื่อ", "Rename", "重命名"]} /></Row>
        <Row hl>🔗 <X t={["แชร์ · ใครเห็นได้บ้าง · ลิงก์", "Share · who can see · link", "共享 · 可见人员 · 链接"]} /></Row>
        <Row><X t={["ลบมุมมอง", "Delete view", "删除视图"]} /></Row>
      </div>
    </Frame>);
}
function People() {
  return (
    <Frame title={<X t={["แชร์", "Share", "分享"]} />}>
      <Tabs on={0} />
      <Row><span className="flex-1"><X t={["เจ้าของ", "Owner", "所有者"]} />: Tiw</span><Pill tone="ok"><X t={["แก้ได้", "Edit", "可编辑"]} /></Pill></Row>
      <Btn primary hl>👥 <X t={["แชร์ให้ทุกคนในทีมที่มีสิทธิ์เห็น", "Share with everyone on the team who can see it", "分享给有权限的全体团队"]} /></Btn>
      <Row hl><span className="text-muted">🔍</span><span className="flex-1 text-muted"><X t={["เพิ่มคน — พิมพ์ชื่อ", "Add people — type a name", "添加人员 — 输入姓名"]} /></span></Row>
    </Frame>);
}
function Links() {
  return (
    <Frame title={<X t={["แชร์", "Share", "分享"]} />}>
      <Tabs on={1} />
      <div className="flex gap-1"><Btn hl>⚡ <X t={["ข้อมูลสด", "Live data", "实时数据"]} /></Btn><Btn>📷 <X t={["ภาพนิ่ง ณ ตอนนี้", "Snapshot now", "当前快照"]} /></Btn></div>
      <div className="flex gap-1 items-center"><span className="text-muted"><X t={["หมดอายุ", "Expires", "过期"]} /></span><Pill>1</Pill><Pill tone="brand">7</Pill><Pill>30</Pill><Pill>90</Pill><Pill>∞</Pill></div>
      <div className="flex justify-end"><Btn primary hl>🔗 <X t={["สร้างลิงก์", "Create link", "创建链接"]} /></Btn></div>
      <Row><span className="flex-1 font-mono truncate">…/share/view/3f9a…</span><Pill tone="ok"><X t={["ใช้งานอยู่", "Active", "有效"]} /></Pill><Btn><X t={["คัดลอก", "Copy", "复制"]} /></Btn></Row>
    </Frame>);
}

export const SHARE_DEMOS: Record<string, ComponentType> = {
  "share-view-menu": ViewMenu,
  "share-people": People,
  "share-links": Links,
};
