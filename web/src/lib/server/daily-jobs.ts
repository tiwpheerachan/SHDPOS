// =====================================================================
// งานรายวันในโปรเซสเว็บ (เริ่มจาก instrumentation.ts · ไม่ขึ้นกับการตั้งค่า OneWarehouse)
//   • แต้มหมดอายุ: เรียก pos_daily_points_expiry ทุก 30 นาที — DB รันจริงวันละครั้ง (ล็อก + audit ของวัน) หลายอินสแตนซ์ปลอดภัย
//   • ปิดได้ด้วย DAILY_JOBS=0
// =====================================================================
import { supabaseAdmin } from "@/lib/supabase/admin";
import { dataverseReady, syncLegacyRecent } from "@/lib/server/dataverse";
import { SYNC_BUSY, syncDvCatalog } from "@/lib/server/dv-catalog";
import { drainDvEvents } from "@/lib/server/dv-events";

const g = globalThis as unknown as { __dailyJobs?: boolean };

export function startDailyJobs(): void {
  if (g.__dailyJobs || process.env.DAILY_JOBS === "0") return;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return; // โหมดเดโม
  g.__dailyJobs = true;
  const run = async () => {
    try {
      const { data, error } = await supabaseAdmin().rpc("pos_daily_points_expiry");
      if (error) throw new Error(error.message);
      const r = data as { ran: boolean; points?: number; day: string };
      if (r?.ran) console.log(JSON.stringify({ at: new Date().toISOString(), points_expired: r.points ?? 0, day: r.day }));
    } catch (e) { console.error("[daily-jobs:points-expiry]", e instanceof Error ? e.message : e); }
  };
  setTimeout(() => void run(), 60_000);
  setInterval(() => void run(), 30 * 60_000);

  // ราคาปกติที่ตั้งล่วงหน้า: เขียนลง products.price เมื่อถึงเวลา (ราคาขายใช้ถูกตั้งแต่วินาทีแรกอยู่แล้วผ่าน pos_effective_prices)
  const listSchedules = async () => {
    try {
      const { data, error } = await supabaseAdmin().rpc("pos_apply_due_list_schedules");
      if (error) throw new Error(error.message);
      if (Number(data) > 0) console.log(JSON.stringify({ at: new Date().toISOString(), list_price_schedules_applied: data }));
    } catch (e) { console.error("[daily-jobs:list-schedules]", e instanceof Error ? e.message : e); }
  };
  setTimeout(() => void listSchedules(), 15_000);
  setInterval(() => void listSchedules(), 60_000);

  // ยอดขายระบบเดิม (Lark ผ่าน Dataverse): เดือนนี้ทุก 15 นาที · เดือนก่อนทุกชั่วโมง (ระบบเดิมยังใช้คู่กัน/แก้ย้อนหลังได้) · ปิดด้วย LEGACY_SYNC=0
  // ดึงทันทีเมื่อเปิดเซิร์ฟเวอร์ (ไม่ต้องรอ 3 นาที) — ข้อมูลบนแดชบอร์ดจะไม่ค้างหลังรีสตาร์ต/ดีพลอย
  if (dataverseReady() && process.env.LEGACY_SYNC !== "0") {
    let tick = 0;
    const legacy = async () => {
      try {
        const r = await syncLegacyRecent(supabaseAdmin(), { includePrev: tick++ % 4 === 0 });
        console.log(JSON.stringify({ at: new Date().toISOString(), legacy_sync: r.map((x) => x.fetched) }));
      } catch (e) { console.error("[daily-jobs:legacy-sync]", e instanceof Error ? e.message : e); }
    };
    setTimeout(() => void legacy(), 20_000);
    setInterval(() => void legacy(), 15 * 60_000);
  }

  // แคตตาล็อก Dataverse (สภาพสินค้า/แบรนด์/กลุ่ม/หมวด) ทุก 6 ชั่วโมง · ปิดด้วย DV_CATALOG_SYNC=0
  if (dataverseReady() && process.env.DV_CATALOG_SYNC !== "0") {
    const catalog = async () => {
      try {
        const r = await syncDvCatalog(supabaseAdmin(), { kind: "auto" });
        console.log(JSON.stringify({ at: new Date().toISOString(), dv_catalog: r.skus, pos: r.pos }));
      } catch (e) { if (!(e instanceof Error && e.message === SYNC_BUSY)) console.error("[daily-jobs:dv-catalog]", e instanceof Error ? e.message : e); }
    };
    setTimeout(() => void catalog(), 5 * 60_000);
    setInterval(() => void catalog(), 6 * 3600_000);
    // webhook ที่ค้าง (เซิร์ฟเวอร์รีสตาร์ตกลางทาง / รอรวมรอบ) · เฉพาะเครื่องที่ตั้ง secret ไว้ = เครื่องที่รับ webhook จริง
    if (process.env.DATAVERSE_WEBHOOK_SECRET) setInterval(() => void drainDvEvents().catch((e) => console.error("[daily-jobs:dv-webhook]", e instanceof Error ? e.message : e)), 60_000);
  }
}
