// ตัวตั้งเวลาโหลดซ้ำแบบประหยัด — ใช้แทน setInterval(load, ms) ของงาน "ดึงข้อมูลใหม่เป็นระยะ"
//   · แท็บซ่อน/จอดับ = ไม่ยิง (ไม่กินเน็ต/แบต/โควตาเซิร์ฟเวอร์ของเครื่องที่ไม่มีใครดู)
//   · กลับมาเห็นอีกครั้งและเลยรอบไปแล้ว = ยิงทันทีหนึ่งครั้ง (ข้อมูลไม่ค้าง)
//   · รอบก่อนยังไม่จบ = ข้ามรอบนี้ (กันคำขอซ้อนเมื่อเซิร์ฟเวอร์ช้า)
//   คืนฟังก์ชันยกเลิก (ใส่ใน cleanup ของ useEffect)
export function pollWhileVisible(fn: () => unknown, ms: number, opts: { runNow?: boolean } = {}): () => void {
  if (typeof window === "undefined") return () => {};
  let last = 0, busy = false, stopped = false;
  const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
  const run = () => {
    if (stopped || busy) return;
    last = Date.now();
    let p: unknown;
    try { p = fn(); } catch { return; }
    if (p && typeof (p as Promise<unknown>).then === "function") {
      busy = true;
      (p as Promise<unknown>).then(() => { busy = false; }, () => { busy = false; });
    }
  };
  if (opts.runNow) run(); else last = Date.now();
  const timer = window.setInterval(() => { if (!hidden()) run(); }, ms);
  const onVis = () => { if (!hidden() && Date.now() - last >= ms) run(); };
  document.addEventListener("visibilitychange", onVis);
  return () => { stopped = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVis); };
}
