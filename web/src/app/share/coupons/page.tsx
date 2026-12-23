// หน้าแชร์คูปองเดิมอ่านข้อมูลในเครื่อง คนนอกเปิดแล้วว่างเปล่า → ปิด แล้วส่งไปหน้าแคมเปญ (แชร์รายงานใช้ปุ่ม "แชร์" ของแต่ละหน้าแทน)
import { redirect } from "next/navigation";
export default function ShareCouponsPage() { redirect("/admin/campaigns"); }
