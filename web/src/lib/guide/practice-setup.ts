// เตรียมสถานการณ์ฝึกในโหมดพาทำ — ให้บทหน้าร้านมี "ของให้ทำ" ตั้งแต่ขั้นแรก
//   • ยังไม่เลือกสาขา → เลือกสาขาหน้าร้าน (ไม่ใช่คลัง) ที่มองเห็นให้
//   • ยังไม่เปิดกะ → ใช้ "กะฝึก" ในเครื่อง (ไม่ส่งไปไหน · การเปิดกะจริงเป็นการบันทึก จึงฝึกผ่านกะจำลองแทน)
//   • ตะกร้าว่าง → ใส่สินค้าตัวอย่าง 1 ชิ้น (มีราคา · เปิดขาย · ไม่ต้องสแกน SN · มีของในสาขาถ้าหาได้)
//   ออกจากโหมดพาทำ = ล้างตะกร้าตัวอย่าง + ปิดกะฝึก + คืนสาขาเดิม
//   ปิดแท็บกลางคัน → ครั้งหน้าที่เปิดแอป cleanupStalePractice() คืนค่าให้ (session ถูกจำในเครื่อง)
import { useSession } from "@/lib/store/session";
import { useCart } from "@/lib/store/cart";
import { listBranches, getTerminalForBranch, stockForBranch } from "@/lib/data/repo";
import { db } from "@/lib/offline/db";
import { visibleBranchIds } from "@/lib/permissions";
import { availableQty } from "@/lib/stock";
import { priceOf } from "@/lib/pricing/price-book";
import { onSandboxExit, isSandbox } from "@/lib/guide/sandbox";
import type { GuideTopic } from "@/lib/guide/types";
import type { Shift } from "@/lib/types";

export const PRACTICE_SHIFT_ID = "practice-shift";
const PREV_KEY = "shdpos.practice-prev";

/** บทนี้ต้องมีตะกร้า/สาขา/กะไหม — เริ่มหรือมีขั้นที่หน้าขาย */
export const needsSellSetup = (t: GuideTopic) =>
  t.start.startsWith("/pos/sell") || t.steps.some((s) => s.path?.startsWith("/pos/sell"));

type Prev = { branchId: string | null; terminalId: string | null; shift: Shift | null; changedBranch: boolean; addedCart: boolean };

function restore(prev: Prev) {
  const ses = useSession.getState();
  if (ses.shift?.id === PRACTICE_SHIFT_ID) ses.setShift(prev.shift);
  if (prev.changedBranch) ses.setBranch(prev.branchId, prev.terminalId);
  if (prev.addedCart) useCart.getState().clear();
  try { localStorage.removeItem(PREV_KEY); } catch { /* ignore */ }
}

/** เปิดแอปมาแล้วยังมีกะฝึกค้าง (เช่น ปิดแท็บระหว่างฝึก) → คืนค่าเดิม */
export function cleanupStalePractice() {
  if (isSandbox()) return;
  const ses = useSession.getState();
  let prev: Prev | null = null;
  try { prev = JSON.parse(localStorage.getItem(PREV_KEY) || "null"); } catch { /* ignore */ }
  if (prev) restore({ ...prev, addedCart: false });
  else if (ses.shift?.id === PRACTICE_SHIFT_ID) ses.setShift(null);
}

/** ค่าที่ใช้แทนตัวอย่างในขั้นฝึกกรอก (เช่น ช่องค้นหาสินค้า = SKU ของสินค้าตัวอย่างที่มีจริงในสาขา) */
export const practiceHints: { query?: string } = {};

let prepared = false;
export async function prepareSellPractice(): Promise<{ branch?: string; product?: string; shift?: boolean } | null> {
  if (prepared) return null;
  prepared = true;
  const ses = useSession.getState();
  const emp = ses.employee; if (!emp) { prepared = false; return null; }
  const out: { branch?: string; product?: string; shift?: boolean } = {};
  const prev: Prev = { branchId: ses.branchId, terminalId: ses.terminalId, shift: ses.shift, changedBranch: false, addedCart: false };

  let bid = ses.branchId;
  if (!bid) {
    const all = (await listBranches()).filter((b) => b.branch_type !== "warehouse");
    const vis = new Set(visibleBranchIds(emp, all.map((b) => b.id)));
    const cands = all.filter((b) => vis.has(b.id));
    // เลือกสาขาที่มีของพร้อมขายก่อน
    for (const b of cands) { const st = await stockForBranch(b.id); if ([...st.values()].some((r) => availableQty(r) > 0)) { bid = b.id; break; } }
    bid = bid ?? cands[0]?.id ?? null;
    if (bid) { const term = await getTerminalForBranch(bid); ses.setBranch(bid, term?.id ?? null); prev.changedBranch = true; out.branch = cands.find((b) => b.id === bid)?.name ?? bid; }
  }
  // กะฝึก: หน้าขายโหลดกะจริงจากฐานข้อมูลทับทุกครั้งที่เปลี่ยนสาขา → คอยใส่กะฝึกกลับตลอดที่อยู่ในโหมดพาทำ
  const practiceShift = (branchId: string): Shift => ({ id: PRACTICE_SHIFT_ID, shift_no: "PRACTICE", branch_id: branchId, terminal_id: useSession.getState().terminalId, opened_by: emp.id, member_ids: [emp.id], status: "open", opening_cash: 0, total_sales: 0, total_orders: 0, opened_at: new Date().toISOString() });
  const ensureShift = () => { const st = useSession.getState(); if (!isSandbox() || !st.branchId) return; if (!st.shift || st.shift.status !== "open" || st.shift.branch_id !== st.branchId) { st.setShift(practiceShift(st.branchId)); out.shift = true; } };
  ensureShift();
  const unsub = useSession.subscribe(() => ensureShift());
  // สินค้าตัวอย่าง: รอหน้าขายโหลดเสร็จก่อน (หน้าขายล้างตะกร้าตอนโหลดสาขา) แล้วค่อยใส่ ถ้าตะกร้ายังว่าง
  if (bid) {
    for (let i = 0; i < 50 && !document.querySelector('[data-guide="pos-search"]'); i++) await new Promise((r) => setTimeout(r, 300));
    await new Promise((r) => setTimeout(r, 800));
    if (isSandbox() && !useCart.getState().lines.length) {
      const [prods, stock] = await Promise.all([db().products.toArray(), stockForBranch(bid)]);
      // ราคาจริงมาจากสมุดราคาของสาขา (priceOf) ไม่ใช่ราคาในตัวสินค้า · ชอบตัวที่ไม่ต้องสแกน SN และมีของ
      const sellable = (p: (typeof prods)[number]) => p.is_active && priceOf(p) > 0 && (!p.unit_condition || p.unit_condition === "normal");
      const rank = (p: (typeof prods)[number]) => (p.track_serial ? 2 : 0) + (availableQty(stock.get(p.id)) > 0 ? 0 : 1);
      const pick = prods.filter(sellable).sort((a, b) => rank(a) - rank(b))[0];
      if (pick) {
        useCart.getState().addProduct({ ...pick, price: priceOf(pick) }, 1); prev.addedCart = true; out.product = pick.name_th; practiceHints.query = pick.sku;
        // สินค้าที่ต้องมี SN: ใส่ SN ฝึก (ไม่มีอยู่จริง · บิลฝึกไม่ถูกบันทึก) เพื่อให้ไปถึงขั้นรับชำระได้
        if (pick.track_serial) { const ln = useCart.getState().lines.find((l) => l.product_id === pick.id); if (ln) useCart.getState().setLineSerials(ln.lineId, ["PRACTICE-SN-0001"]); }
      }
    }
  }
  try { localStorage.setItem(PREV_KEY, JSON.stringify({ ...prev, addedCart: false })); } catch { /* ignore */ }
  onSandboxExit(() => { prepared = false; practiceHints.query = undefined; unsub(); restore(prev); });
  return out;
}
