// =====================================================================
// แปลข้อความจากเซิร์ฟเวอร์ (error/message ที่ API ตอบเป็นไทย) ตามภาษาที่ผู้ใช้เลือก — ฝั่งเบราว์เซอร์เท่านั้น
//   ข้อมูลคำแปล: server-msg-data.ts (สร้างจาก scripts/gen-server-msg.cjs — ดึงข้อความไทยจาก src/app/api + lib/server + SQL raise)
//   จับคู่: ตรงทั้งข้อความ → แม่แบบ (${...} / %) → ส่วนนำหน้า ("… : " / " — ") + แปลส่วนที่เหลือ → ไม่เจอ = คืนเดิม
//   ติดตั้งครั้งเดียว (installServerMsgTranslation) — แปล field error/message/warning/hint ของ JSON จาก /api/* ตอนเรียก res.json()
// =====================================================================
import { SERVER_MSG } from "./server-msg-data";
import { currentLocale } from "./tr";

const THAI = /[ก-๛]/;
type Tpl = { re: RegExp; vars: string[]; en: string; zh: string; lit: number };
let exact: Map<string, [string, string]> | null = null, tpls: Tpl[] = [], prefixes: [string, [string, string]][] = [];

function build() {
  exact = new Map(); tpls = []; prefixes = [];
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const [k, v] of Object.entries(SERVER_MSG)) {
    if (/\$\{[^}]+\}|%/.test(k)) {
      const vars: string[] = [];
      const src = k.split(/(\$\{[^}]+\}|%)/).map((p, i) => (i % 2 ? (vars.push(p), "([\\s\\S]*?)") : esc(p))).join("");
      tpls.push({ re: new RegExp(`^${src}$`), vars, en: v[0], zh: v[1], lit: k.replace(/\$\{[^}]+\}|%/g, "").length });
    } else exact.set(k, v);
    if (/(: |— | - |：)$/.test(k) || /\($/.test(k)) prefixes.push([k, v]);
  }
  tpls.sort((a, b) => b.lit - a.lit); // ข้อความคงที่ยาวกว่า (เจาะจงกว่า) ก่อน — กันแม่แบบกว้าง ๆ เช่น "${x} ไม่ถูกต้อง" แย่งไป
  prefixes.sort((a, b) => b[0].length - a[0].length);
}

export function translateServerMsg(msg: string, loc = currentLocale(), depth = 0): string {
  if (loc === "th" || !msg || !THAI.test(msg) || depth > 3) return msg;
  if (!exact) build();
  const pick = (v: [string, string]) => (loc === "zh" ? v[1] || v[0] : v[0]);
  const hit = exact!.get(msg) ?? exact!.get(msg.trim());
  if (hit) return pick(hit);
  // ส่วนนำหน้าที่ยาวกว่าข้อความคงที่ของแม่แบบ = เจาะจงกว่า → ใช้ก่อน
  const pre = prefixes.find(([k]) => msg.startsWith(k));
  for (const t of tpls) {
    if (pre && pre[0].length >= t.lit) break;
    const m = t.re.exec(msg); if (!m) continue;
    let out = loc === "zh" ? t.zh || t.en : t.en; let pct = 0;
    t.vars.forEach((v, i) => {
      const val = translateServerMsg(m[i + 1], loc, depth + 1);
      if (v === "%") { let n = -1; out = out.replace(/%/g, (x) => (++n === pct ? val : x)); pct++; } else out = out.split(v).join(val);
    });
    return out;
  }
  if (pre) return pick(pre[1]) + translateServerMsg(msg.slice(pre[0].length), loc, depth + 1);
  // ข้อความประกอบ "ก — ข" / "ก: ข" → แปลทีละส่วนที่รู้จัก
  const parts = msg.split(/( — |: )/);
  if (parts.length > 1) { const tr = parts.map((p, i) => (i % 2 ? p : translateServerMsg(p, loc, depth + 1))); if (tr.join("") !== msg) return tr.join(""); }
  return msg;
}

const FIELDS = ["error", "message", "warning", "hint", "detail"];
function walk(j: unknown, loc: ReturnType<typeof currentLocale>) {
  if (!j || typeof j !== "object" || Array.isArray(j)) return;
  const o = j as Record<string, unknown>;
  for (const f of FIELDS) if (typeof o[f] === "string") o[f] = translateServerMsg(o[f] as string, loc);
  for (const f of ["warnings", "errors"]) if (Array.isArray(o[f])) o[f] = (o[f] as unknown[]).map((x) => (typeof x === "string" ? translateServerMsg(x, loc) : (walk(x, loc), x)));
}

let installed = false;
/** ติดตั้งครั้งเดียวในเบราว์เซอร์: Response.json() ของ /api/* แปลข้อความเซิร์ฟเวอร์ตามภาษาปัจจุบัน (ภาษาไทย = ไม่แตะ) */
export function installServerMsgTranslation() {
  if (installed || typeof window === "undefined" || typeof Response === "undefined") return;
  installed = true;
  const orig = Response.prototype.json;
  Response.prototype.json = async function (this: Response) {
    const data = await orig.call(this);
    try {
      const loc = currentLocale();
      if (loc !== "th" && this.url && new URL(this.url, location.href).origin === location.origin && new URL(this.url, location.href).pathname.startsWith("/api/")) walk(data, loc);
    } catch { /* แปลไม่ได้ = คืนข้อมูลเดิม */ }
    return data;
  };
}
