"use client";
// =====================================================================
// บริบท "เปลี่ยนสินค้า" ที่ส่งจากหน้าคืน/เปลี่ยน → หน้าขาย (เก็บในเครื่อง รอดการรีเฟรช)
//   หน้าขายแนบ exchange_return_id ไปกับการจอง Checkout กลาง → เซิร์ฟเวอร์ใส่ "เครดิตจากการคืน RT-…" ให้เอง (0156)
//   ขายสำเร็จ/ยกเลิก → ล้าง · ผูกกับสาขา (สลับสาขาแล้วไม่ใช้)
// =====================================================================
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface ExchangeLine { product_id: string; sku: string; name: string; qty: number; unit_price: number; serial: string | null }
export interface ExchangeCtx {
  returnId: string;
  returnNo: string;
  orderNo: string;
  branchId: string;
  /** มูลค่าคืนของเดิม (เครดิตสูงสุดที่ใช้ได้) */
  credit: number;
  refundMethod: string | null;
  lines: ExchangeLine[];
  customer: { id: string | null; name: string; phone: string } | null;
  at: string;
}

interface State {
  ctx: ExchangeCtx | null;
  start: (c: ExchangeCtx) => void;
  clear: () => void;
}

export const useExchange = create<State>()(
  persist(
    (set) => ({
      ctx: null,
      start: (c) => set({ ctx: c }),
      clear: () => set({ ctx: null }),
    }),
    { name: "shdpos.exchange" },
  ),
);
