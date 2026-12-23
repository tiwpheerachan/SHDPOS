// ความเคลื่อนไหวสต๊อก (หน้าเดิมเห็นแค่ประวัติในเครื่อง) → รวมกับ "สมุดสต๊อก" ที่มีทุกรายการจากทุกเครื่อง
import { redirect } from "next/navigation";
export default function MovementPage() { redirect("/admin/inventory?tab=ledger"); }
