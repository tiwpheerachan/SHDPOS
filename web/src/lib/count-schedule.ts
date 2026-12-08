// =====================================================================
// ตารางนับสต๊อก (0144) — กฎความถี่ฝั่ง TS ให้ตรงกับ pos_count_generate ทุกประการ
//   daily   : (วัน − วันเริ่ม) % ทุก N = 0
//   weekly  : วันในสัปดาห์อยู่ใน weekdays (0=อา..6=ส) และ (สัปดาห์ที่ (นับอาทิตย์เป็นต้นสัปดาห์) − สัปดาห์ของวันเริ่ม) % N = 0
//   monthly : วันที่อยู่ใน monthdays (0 = วันสุดท้ายของเดือน) และ (เดือน − เดือนของวันเริ่ม) % N = 0
//   ช่วง: ตั้งแต่ start_date ถึง end_date (ถ้ามี) · เวลาเริ่ม start_time (เวลาไทย) · ต้องเสร็จภายใน window_min นาที
// ใช้ทั้งหน้าตั้งตาราง (พรีวิวรอบถัดไป) และ API (ตรวจว่ารอบเดิมยังตรงตารางไหม)
// =====================================================================

export type CountFreq = "daily" | "weekly" | "monthly";
export type SchedulePlan = {
  freq: CountFreq; every: number; weekdays: number[]; monthdays: number[];
  start_date: string; end_date: string | null; start_time: string; window_min: number;
};

const DAY = 86400_000;
const BKK = 7 * 3600_000;
/** "YYYY-MM-DD" → เลขวัน (UTC) */
export const dayNum = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY);
export const dayStr = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** วันนี้ตามเวลาไทย */
export const bkkToday = (now = Date.now()) => new Date(now + BKK).toISOString().slice(0, 10);
const dow = (n: number) => ((n % 7) + 4 + 7) % 7; // 1970-01-01 = พฤหัส (4)

/** วันนี้ตรงตารางไหม (กฎเดียวกับ pos_count_generate) */
export function matchesDate(p: SchedulePlan, date: string): boolean {
  const d = dayNum(date), s = dayNum(p.start_date);
  if (d < s) return false;
  if (p.end_date && d > dayNum(p.end_date)) return false;
  const every = Math.max(1, p.every || 1);
  if (p.freq === "daily") return (d - s) % every === 0;
  if (p.freq === "weekly") {
    const wd = dow(d);
    if (!p.weekdays.includes(wd)) return false;
    return Math.floor(((d - wd) - (s - dow(s))) / 7) % every === 0;
  }
  const dt = new Date(d * DAY), st = new Date(s * DAY);
  const dom = dt.getUTCDate();
  const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  const hit = p.monthdays.includes(dom) || (p.monthdays.includes(0) && dom === last);
  const md = (dt.getUTCFullYear() * 12 + dt.getUTCMonth()) - (st.getUTCFullYear() * 12 + st.getUTCMonth());
  return hit && md % every === 0;
}

/** เวลาเริ่ม/ครบกำหนดของรอบในวันนั้น (ISO, UTC) */
export function slotTimes(p: Pick<SchedulePlan, "start_time" | "window_min">, date: string) {
  const [h, m] = (p.start_time || "00:00").split(":").map((x) => Number(x) || 0);
  const start = dayNum(date) * DAY + (h * 60 + m) * 60_000 - BKK;
  return { starts_at: new Date(start).toISOString(), due_at: new Date(start + p.window_min * 60_000).toISOString() };
}

/** รอบถัดไป n รอบ นับจากวันที่ from (รวม) — ค้นไม่เกิน ~3 ปี */
export function nextOccurrences(p: SchedulePlan, from: string, n = 6) {
  const out: { date: string; starts_at: string; due_at: string }[] = [];
  let d = Math.max(dayNum(from), dayNum(p.start_date));
  const end = p.end_date ? dayNum(p.end_date) : Infinity;
  for (let i = 0; i < 1100 && out.length < n && d <= end; i++, d++) {
    const ds = dayStr(d);
    if (matchesDate(p, ds)) out.push({ date: ds, ...slotTimes(p, ds) });
  }
  return out;
}

/** "HH:MM" + นาที → "HH:MM" (+วัน) */
export function endClock(start: string, minutes: number) {
  const [h, m] = (start || "00:00").split(":").map((x) => Number(x) || 0);
  const t = h * 60 + m + minutes, days = Math.floor(t / 1440), r = t % 1440;
  return { clock: `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`, days };
}

type Lx = (th: string, en: string, zh: string) => string;
export const WD_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
export const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WD_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** ระยะเวลาเป็นคำ เช่น 1 ชม. 30 นาที / 2 วัน */
export function durationText(min: number, L: Lx) {
  if (min % 1440 === 0) return L(`${min / 1440} วัน`, `${min / 1440} day(s)`, `${min / 1440} 天`);
  const h = Math.floor(min / 60), m = min % 60;
  const parts: string[] = [];
  if (h) parts.push(L(`${h} ชม.`, `${h} h`, `${h} 小时`));
  if (m) parts.push(L(`${m} นาที`, `${m} min`, `${m} 分钟`));
  return parts.join(" ");
}

/** ความถี่เป็นภาษาคน เช่น "ทุก 2 สัปดาห์ จ., พฤ. 20:00–21:30" */
export function describeSchedule(p: SchedulePlan, L: Lx) {
  const every = Math.max(1, p.every || 1);
  const wd = (i: number) => L(WD_TH[i], WD_EN[i], WD_ZH[i]);
  let head: string;
  if (p.freq === "daily") head = every === 1 ? L("ทุกวัน", "Daily", "每天") : L(`ทุก ${every} วัน`, `Every ${every} days`, `每 ${every} 天`);
  else if (p.freq === "weekly") {
    const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => p.weekdays.includes(d)).map(wd).join(", ");
    head = (every === 1 ? L("ทุกสัปดาห์", "Weekly", "每周") : L(`ทุก ${every} สัปดาห์`, `Every ${every} weeks`, `每 ${every} 周`)) + (days ? ` ${days}` : "");
  } else {
    const ds = [...p.monthdays].filter((d) => d > 0).sort((a, b) => a - b).map(String);
    if (p.monthdays.includes(0)) ds.push(L("วันสุดท้าย", "last day", "最后一天"));
    head = (every === 1 ? L("ทุกเดือน", "Monthly", "每月") : L(`ทุก ${every} เดือน`, `Every ${every} months`, `每 ${every} 个月`)) + (ds.length ? ` ${L("วันที่", "on", "日期")} ${ds.join(", ")}` : "");
  }
  const end = endClock(p.start_time, p.window_min);
  const endTxt = end.days ? `${end.clock} (+${end.days}${L(" วัน", "d", "天")})` : end.clock;
  return `${head} ${p.start_time.slice(0, 5)}–${endTxt}`;
}
