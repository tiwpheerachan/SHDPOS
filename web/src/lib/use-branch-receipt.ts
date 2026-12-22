"use client";
// แม่แบบใบเสร็จของสาขาสำหรับหน้าจอ — แสดงที่จำไว้ก่อน แล้วอัปเดตจากหลังบ้าน (ตอนเปิด · กลับมาที่แท็บ · สั่ง refresh หลังขาย)
import { useCallback, useEffect, useRef, useState } from "react";
import { cachedBranchReceipt, loadBranchReceipt, type BranchReceipt } from "./receipt-template-client";

export function useBranchReceipt(branchId: string | null | undefined, live: boolean): { receipt: BranchReceipt | null; refresh: () => void } {
  const [receipt, setReceipt] = useState<BranchReceipt | null>(null);
  const cur = useRef(branchId); cur.current = branchId;
  const refresh = useCallback(() => {
    if (!branchId || !live) return;
    void loadBranchReceipt(branchId).then((v) => { if (v && cur.current === branchId) setReceipt(v); });
  }, [branchId, live]);
  useEffect(() => {
    setReceipt(cachedBranchReceipt(branchId));
    refresh();
    const onShow = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onShow); window.addEventListener("focus", onShow);
    return () => { document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", onShow); };
  }, [branchId, refresh]);
  return { receipt, refresh };
}
