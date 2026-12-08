// โหมด "พาทำ" (sandbox) — ผู้เรียนกด/กรอกบนหน้าจริงได้ทุกอย่าง แต่ "ไม่มีอะไรถูกบันทึกจริง"
//   กันทุกทางที่แอปบันทึกข้อมูล:
//   1) fetch ไป /api/* ที่ไม่ใช่ GET (ยกเว้นเส้นทางอ่าน/คู่มือ)            → ตอบกลับว่า "จำลอง ไม่บันทึกจริง"
//   2) fetch ไป Supabase REST ที่ไม่ใช่ GET (insert/update/delete) และ rpc ที่ไม่ใช่ฟังก์ชันอ่าน → เช่นเดียวกัน
//   3) ฐานข้อมูลในเครื่อง (Dexie) ตารางข้อมูลงาน + คิวส่งขึ้นเซิร์ฟเวอร์       → ยกเลิกการเขียน (ไม่มีอะไรค้างไปซิงก์ทีหลัง)
//   รายการที่ไม่รู้จัก = กันไว้ก่อน (ปลอดภัยกว่าปล่อย)
import { create } from "zustand";
import { db } from "@/lib/offline/db";

type Hit = { at: number; what: string };
export const useSandbox = create<{ on: boolean; hits: number; last: Hit | null }>(() => ({ on: false, hits: 0, last: null }));
export const isSandbox = () => useSandbox.getState().on;

let msg = "โหมดพาทำ: ระบบจำลองให้ดู — ไม่ได้บันทึกจริง";
/** ข้อความแจ้งตามภาษาปัจจุบัน (ตั้งจากคอมโพเนนต์) */
export function setSandboxMessage(m: string) { msg = m; }

export class SandboxBlocked extends Error {
  code = "SANDBOX";
  constructor() { super(msg); this.name = "SandboxBlocked"; }
}
const hit = (what: string) => useSandbox.setState((s) => ({ hits: s.hits + 1, last: { at: Date.now(), what } }));

// ── 1+2) fetch ────────────────────────────────────────────────
// rpc ที่เป็น "อ่านอย่างเดียว" (ผ่านได้) — ชื่ออื่นทั้งหมดถูกกัน
const READ_RPC = /(_overview|_calc|_insights|_drill|_stats|_list|_visible|_sales|_reminders|_people|_validate_coupon|_ledger|_daily|_history|_summary|_lookup_order|_login_by_pin|_search|_acl|_page|_positions|_all|_report|_capacity|_detail|_group|_wallet|_expiring|_tier|_bills)$/;
// /api ที่ไม่ใช่ GET แต่ไม่บันทึกข้อมูลงาน (คู่มือ/AI/ล็อกอิน/ค้นหา/พรีวิว)
const API_PASS = /^\/api\/(ai|dev|auth|me|img)(\/|$)|\/(query|search|preview|report|lookup)(\/|$|\?)|^\/api\/pos\/(ow-stock-check|serial-lookup|order-summary|order-trace)$/;

// POST ที่เป็นการคำนวณ/พรีวิวล้วน (ไม่บันทึก) — ระบุด้วย action ในเนื้อ JSON
const GUIDE_LEARNER = new Set(["progress", "begin", "submit", "practice_submit"]);
const READ_ACTIONS = new Set(["simulate", "preview", "calc", "quote"]);
function blockedFetch(url: URL, method: string, body?: unknown): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return false;
  if (typeof body === "string" && url.origin === location.origin) {
    try {
      const action = JSON.parse(body)?.action;
      if (READ_ACTIONS.has(action)) return false;
      // /api/guide: ปล่อยเฉพาะความคืบหน้า/การสอบของผู้เรียนเอง · งานหัวหน้า (กลุ่ม/กำหนดการ/ข้อสอบ/ให้คะแนน/แชร์) = จำลอง
      if (url.pathname === "/api/guide" && GUIDE_LEARNER.has(action)) return false;
    } catch { /* ไม่ใช่ JSON */ }
  }
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return !API_PASS.test(url.pathname);
  if (/\/rest\/v1\//.test(url.pathname)) {
    const rpc = url.pathname.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)/i)?.[1];
    return rpc ? !READ_RPC.test(rpc) : true;
  }
  if (/\/storage\/v1\/object\//.test(url.pathname)) return true; // อัปโหลดไฟล์
  return false;
}

let installed = false;
function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    if (isSandbox()) {
      try {
        const req = input instanceof Request ? input : null;
        const url = new URL(req ? req.url : String(input), location.href);
        const method = (init?.method ?? req?.method ?? "GET").toUpperCase();
        // หน้าขาย: จำลองขั้นจอง/สถานะ/รับเงินทีละช่องทาง ให้หน้าต่างรับชำระเปิดฝึกได้ · ขั้นปิดบิล (commit) ยังกันไว้
        if (url.origin === location.origin && url.pathname === "/api/pos/checkout" && method === "POST") {
          let action = ""; try { action = JSON.parse(String(init?.body ?? "{}"))?.action ?? ""; } catch { /* ignore */ }
          const fake: Record<string, unknown> | null = action === "reserve" || action === "renew" || action === "release" || action === "record" ? { ok: true, sandbox: true }
            : action === "status" ? { status: "reserved", payments: [], sandbox: true } : null;
          if (fake) { if (action === "record") hit("checkout:record"); return new Response(JSON.stringify(fake), { status: 200, headers: { "Content-Type": "application/json" } }); }
          if (action === "commit") setTimeout(clearPracticeCheckout, 0); // จบบิลฝึก → ล้างรายการรับชำระค้าง ฝึกบิลใหม่ต่อได้
        }
        if (blockedFetch(url, method, init?.body)) {
          hit(`${method} ${url.pathname.replace(/^\/rest\/v1\//, "")}`);
          // รูปแบบที่ทั้ง /api (error) และ PostgREST (message/code) แสดงผลได้
          return new Response(JSON.stringify({ ok: false, sandbox: true, error: msg, message: msg, code: "SANDBOX", hint: null, details: null }), { status: 423, headers: { "Content-Type": "application/json" } });
        }
      } catch { /* url แปลก = ปล่อยผ่านแบบเดิม */ }
    }
    return orig(input as RequestInfo, init);
  };
  // ── 3) Dexie: ตารางข้อมูลงาน + คิวซิงก์ (ตารางแคชแคตตาล็อก/ตั้งค่าไม่กัน ไม่งั้นโหลดข้อมูลไม่ได้)
  try {
    const d = db();
    for (const t of [d.orders, d.returns, d.quotations, d.transfers, d.shifts, d.approvals, d.audit, d.pending, d.holds, d.stock_counts, d.customers]) {
      const guard = () => { if (isSandbox()) { hit(`local:${t.name}`); throw new SandboxBlocked(); } };
      t.hook("creating", guard); t.hook("updating", guard); t.hook("deleting", guard);
    }
  } catch { /* ไม่มี IndexedDB (เช่นโหมดส่วนตัวบางเบราว์เซอร์) */ }
}

// กุญแจ localStorage ของการรับชำระที่ค้าง (หน้าขายเขียนก่อนจอง) — สร้างระหว่างฝึก = ลบตอนออก ไม่ให้บล็อกบิลจริงถัดไป
const CHECKOUT_KEYS = /^shdpos\.(checkout|payment):/;
let keysBefore: Set<string> | null = null;
const lsKeys = () => { try { return new Set(Object.keys(localStorage).filter((k) => CHECKOUT_KEYS.test(k))); } catch { return new Set<string>(); } };
const onExit: (() => void)[] = [];
/** งานเก็บกวาดเมื่อออกจากโหมดพาทำ (เช่น ล้างตะกร้าตัวอย่าง) */
export function onSandboxExit(fn: () => void) { onExit.push(fn); }

function clearPracticeCheckout() { try { for (const k of lsKeys()) if (!keysBefore?.has(k)) localStorage.removeItem(k); } catch { /* ignore */ } }

export function enterSandbox() { install(); if (!isSandbox()) { keysBefore = lsKeys(); useSandbox.setState({ on: true, hits: 0, last: null }); } }
export function exitSandbox() {
  if (!isSandbox()) return;
  useSandbox.setState({ on: false });
  clearPracticeCheckout();
  keysBefore = null;
  for (const fn of onExit.splice(0)) { try { fn(); } catch { /* ignore */ } }
}
