// =====================================================================
// ตรวจคู่มือในแอป "ตอนรันจริง" (runtime) — ทุกเรื่อง ทุกขั้น บนเบราว์เซอร์จริง
//   check-guide.cjs ตรวจแค่ว่า data-guide มีในโค้ด · สคริปต์นี้ตรวจว่า "ตอนสอนจริง" จุดนั้นโผล่บนจอ มองเห็น ไม่ซ้ำ
//   และกรอบไฮไลต์ (spotlight) ที่คู่มือวาด ทับตรงกับปุ่มจริง (IoU ≥ 0.8) + ตามติดเมื่อเลื่อนจอ
//
//   รัน (dev server ต้องเปิดอยู่ที่ BASE · ค่าเริ่มต้น http://localhost:3100):
//     npx tsx --env-file=.env.local scripts/audit-guide-runtime.ts [--vp desktop|phone|both] [--mode practice|explain]
//          [--topics id1,id2] [--group pos] [--workers 2] [--out <dir>] [--limit N]
//   ผลลัพธ์: <out>/results-<vp>.json + summary.md + รูปจอของขั้นที่ไม่ผ่าน (<out>/shots/<vp>/<topic>-<n>.png)
//
//   ความปลอดภัย: กันทุกคำขอที่ไม่ใช่ GET (ยกเว้น /api/pos/data และ presence ที่เป็นการอ่าน) + โหมดพาทำของคู่มือกันการบันทึกซ้ำอีกชั้น
//   ล็อกอินด้วยคุกกี้ shd_sso ที่เซ็นเอง (signSession) แล้วกด "เข้าสู่ระบบ" · สาขา = สาขา UAT (เลือกในเบราว์เซอร์ทดสอบเท่านั้น)
//   ปิดเสียงทั้งหมด · ทำงานทีละ 2 หน้า (dev server/ฐานข้อมูลใช้ร่วมกัน)
//   ต้องมี playwright-core (ตั้ง PLAYWRIGHT_CORE=<path> ได้) + Google Chrome ในเครื่อง (ตั้ง CHROME_PATH ได้)
// =====================================================================
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { GUIDE_TOPICS } from "../src/lib/guide/registry";
import type { GuideTopic } from "../src/lib/guide/types";

const BASE = process.env.BASE || "http://localhost:3100";
const EMAIL = (process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS || "").split(",")[0].trim();
const arg = (k: string, d?: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const VP = arg("vp", "both")!, MODE = (arg("mode", "practice") as "practice" | "explain");
const OUT = path.resolve(arg("out", path.join(os.tmpdir(), "guide-audit"))!);
const WORKERS = Math.max(1, Math.min(3, Number(arg("workers", "2"))));
const ONLY = arg("topics")?.split(",").filter(Boolean), GROUP = arg("group"), LIMIT = Number(arg("limit", "0"));
const IOU_MIN = 0.8;
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
function loadPlaywright(): Any {
  const req = createRequire(import.meta.url);
  const tries = [process.env.PLAYWRIGHT_CORE, "playwright-core", "playwright",
    path.join(os.homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core")].filter(Boolean) as string[];
  for (const t of tries) { try { return req(t); } catch { /* next */ } }
  throw new Error("ไม่พบ playwright-core — ตั้ง PLAYWRIGHT_CORE=<path ของ playwright-core>");
}
const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// ── โค้ดที่รันในหน้าเว็บ (สตริง JS ล้วน กัน tsx ใส่ helper ที่หน้าเว็บไม่มี) ─────────────
const PAGE_FNS = String.raw`
window.__gaudit = {
  card() { return document.querySelector('[data-guide-card]'); },
  overlay() { const c = this.card(); return document.querySelector('[data-guide-overlay]') || (c && c.parentElement) || null; },
  spot() {
    const o = this.overlay(); if (!o) return null;
    const s = o.querySelector('[data-guide-spot]') || Array.from(o.children).find((d) => (d.style && d.style.boxShadow || '').includes('9999px'));
    if (!s) return null; const r = s.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };
  },
  stepInfo() {
    const c = this.card(); if (!c) return null;
    const ds = c.getAttribute('data-guide-step');
    if (ds != null) return { step: Number(ds), total: Number(c.getAttribute('data-guide-total')), state: c.getAttribute('data-guide-state') };
    const m = (c.textContent || '').match(/ขั้นที่\s*(\d+)\s*\/\s*(\d+)/); if (!m) return null;
    const t = c.textContent || '';
    const missing = t.includes('ยังไม่เห็นจุดนี้บนหน้าจอ') || (t.includes('ตัวอย่างหน้าจอเมื่อมีข้อมูลจริง') && !this.spot());
    return { step: Number(m[1]) - 1, total: Number(m[2]), state: missing ? 'missing' : (this.spot() ? 'found' : 'searching') };
  },
  visibleFrac(el) {
    // ส่วนของ element ที่อยู่ในจอ และไม่ถูกตัดโดยกล่องเลื่อน (overflow) ที่ห่ออยู่
    const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return { frac: 0, clip: null };
    let L = Math.max(0, r.left), T = Math.max(0, r.top), R = Math.min(innerWidth, r.right), B = Math.min(innerHeight, r.bottom);
    let clipBy = null;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(hidden|auto|scroll|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
        const q = p.getBoundingClientRect();
        const nL = Math.max(L, q.left), nT = Math.max(T, q.top), nR = Math.min(R, q.right), nB = Math.min(B, q.bottom);
        if ((nR - nL) * (nB - nT) < (R - L) * (B - T) - 1 && !clipBy) clipBy = (p.getAttribute('data-guide') || p.tagName.toLowerCase() + '.' + String(p.className).split(' ').slice(0, 3).join('.'));
        L = nL; T = nT; R = nR; B = nB;
      }
    }
    const a = Math.max(0, R - L) * Math.max(0, B - T);
    // จุดที่ใหญ่กว่าจอ/กล่องเลื่อน: เทียบกับพื้นที่ที่ "เห็นได้มากที่สุด" (ไม่ใช่ทั้งตัว) — ตารางยาวทั้งหน้าไม่นับว่าหลุดจอ
    let cL = 0, cT = 0, cR = innerWidth, cB = innerHeight;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(hidden|auto|scroll|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) { const q = p.getBoundingClientRect(); cL = Math.max(cL, q.left); cT = Math.max(cT, q.top); cR = Math.min(cR, q.right); cB = Math.min(cB, q.bottom); } }
    const maxA = Math.max(1, Math.min(r.width, Math.max(0, cR - cL)) * Math.min(r.height, Math.max(0, cB - cT)));
    return { frac: Math.min(1, a / maxA), clip: clipBy, vis: { x: L, y: T, w: Math.max(0, R - L), h: Math.max(0, B - T) } };
  },
  styleHidden(el) {
    for (let p = el; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return true; }
    return false;
  },
  iou(a, b) {
    if (!a || !b) return 0;
    const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); const u = a.w * a.h + b.w * b.h - i; return u > 0 ? i / u : 0;
  },
  measure(name, pad) {
    const spot = this.spot();
    const info = this.stepInfo();
    const out = { info, spot, url: location.pathname + location.search };
    if (!name) return Object.assign(out, { kind: 'none' });
    const all = Array.from(document.querySelectorAll('[data-guide="' + CSS.escape(name) + '"]'));
    const sized = all.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const shown = sized.filter((e) => !this.styleHidden(e));
    // element ที่คู่มือเลือกจริง = ตัวที่กรอบตรงที่สุด (ถ้ามีกรอบ) ไม่งั้นตัวแรกที่มีขนาด
    let el = null, best = -1;
    if (spot) for (const e of sized) { const r = e.getBoundingClientRect(); const v = this.iou(spot, { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 }); if (v > best) { best = v; el = e; } }
    if (!el) el = shown[0] || sized[0] || null;
    Object.assign(out, { kind: 'target', count: all.length, sized: sized.length, shown: shown.length });
    if (!el) return out;
    const r = el.getBoundingClientRect();
    const tr = { x: r.left, y: r.top, w: r.width, h: r.height };
    const expect = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
    const vf = this.visibleFrac(el);
    // โดนบังไหม: จุดกลางของส่วนที่มองเห็น
    let occluded = null;
    if (vf.vis && vf.vis.w > 0) {
      const cx = vf.vis.x + vf.vis.w / 2, cy = vf.vis.y + vf.vis.h / 2;
      const hit = document.elementFromPoint(cx, cy);
      if (hit && !(el === hit || el.contains(hit) || hit.contains(el))) {
        occluded = hit.closest('[data-guide-card]') ? 'guide-card' : (hit.getAttribute('data-guide') || hit.tagName.toLowerCase() + '.' + String(hit.className).split(' ').slice(0, 3).join('.'));
      }
    }
    // ถ้าส่วนที่มองเห็นถูกตัด กรอบที่ "ถูก" คือกรอบของส่วนที่มองเห็น (engine ใหม่ตัดให้พอดีจอ)
    const expectVis = vf.vis ? { x: vf.vis.x - pad, y: vf.vis.y - pad, w: vf.vis.w + pad * 2, h: vf.vis.h + pad * 2 } : expect;
    const iou = Math.max(this.iou(spot, expect), this.iou(spot, expectVis));
    const off = spot ? { dx: Math.round(spot.x - expect.x), dy: Math.round(spot.y - expect.y), dw: Math.round(spot.w - expect.w), dh: Math.round(spot.h - expect.h) } : null;
    return Object.assign(out, { target: tr, hidden: this.styleHidden(el), visFrac: Math.round(vf.frac * 100) / 100, clipBy: vf.clip, occluded, iou: Math.round(iou * 100) / 100, off });
  },
  scrollParent(el) {
    for (let p = el.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 4) return p; }
    return document.scrollingElement;
  },
  nudge(name, dy) {
    const el = Array.from(document.querySelectorAll('[data-guide="' + CSS.escape(name) + '"]')).find((e) => e.getBoundingClientRect().width > 0);
    if (!el) return false; const sp = this.scrollParent(el); if (!sp) return false;
    const before = sp.scrollTop; sp.scrollTop = before + dy; return sp.scrollTop !== before ? sp.scrollTop - before : false;
  },
  unnudge(name, dy) { const el = Array.from(document.querySelectorAll('[data-guide="' + CSS.escape(name) + '"]')).find((e) => e.getBoundingClientRect().width > 0); if (el) { const sp = this.scrollParent(el); if (sp) sp.scrollTop -= dy; } },
  clickNext() {
    const c = this.card(); if (!c) return false;
    const b = c.querySelector('[data-guide-next]') || Array.from(c.querySelectorAll('button')).reverse().find((x) => /ถัดไป|เสร็จสิ้น/.test(x.textContent || ''));
    if (!b) return false; b.click(); return true;
  },
};`;

type StepResult = {
  topic: string; step: number; target?: string; path?: string; kind: string; status: "pass" | "fail" | "none" | "skip" | "demo";
  reasons: string[]; url?: string; iou?: number; trackIou?: number; off?: Any; count?: number; shown?: number; visFrac?: number; clipBy?: string | null; occluded?: string | null; shot?: string; ms?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const withGuide = (u: string, id: string) => u + (u.includes("?") ? "&" : "?") + "guide=" + encodeURIComponent(id);

const blocked: Record<string, number> = {};
async function newContext(browser: Any, vp: keyof typeof VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS[vp], deviceScaleFactor: 1, locale: "th-TH", isMobile: vp === "phone", hasTouch: vp === "phone" });
  const u = new URL(BASE);
  await ctx.addCookies([{ name: SSO_COOKIE, value: signSession({ email: EMAIL, union_id: `guide-audit-${EMAIL}`, name: "Guide audit" } as never).value, domain: u.hostname, path: "/", httpOnly: true, sameSite: "Lax" }]);
  // กันทุกคำขอที่ไม่ใช่ GET — ยกเว้นการอ่านข้อมูลหน้าร้าน (/api/pos/data) และ presence
  await ctx.route("**/*", (route: Any) => {
    const req = route.request(); const m = req.method();
    if (m === "GET" || m === "HEAD" || m === "OPTIONS") return route.continue();
    const p = new URL(req.url()).pathname;
    if (p === "/api/pos/data" || /\/presence(\/|$)/.test(p)) return route.continue();
    const k = `${m} ${p.replace(/[0-9a-f-]{36}/g, ":id")}`; blocked[k] = (blocked[k] ?? 0) + 1;
    return route.fulfill({ status: 423, contentType: "application/json", body: JSON.stringify({ ok: false, error: "guide-audit: blocked write", message: "guide-audit: blocked write", code: "SANDBOX" }) });
  });
  // ปิดเสียง + ภาษาไทย + โหมดคู่มือ (ตั้งครั้งเดียวต่อแท็บ)
  await ctx.addInitScript(`(() => {
    try { if (!sessionStorage.getItem('__gaudit_init')) { sessionStorage.setItem('__gaudit_init', '1');
      localStorage.setItem('shdpos.locale', 'th');
      localStorage.setItem('shdpos.guide', JSON.stringify({ state: { done: {}, seenPages: {}, topicId: null, step: 0, voice: false, rate: 1, mode: '${MODE}' }, version: 0 })); } } catch (e) {}
    try { window.speechSynthesis && (window.speechSynthesis.speak = function () {}); } catch (e) {}
    try { HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; } catch (e) {}
  })();`);
  await ctx.addInitScript(PAGE_FNS);
  return ctx;
}

async function login(page: Any) {
  await page.goto(`${BASE}/pos`, { waitUntil: "domcontentloaded", timeout: 240_000 }).catch(() => page.goto(`${BASE}/pos`, { waitUntil: "domcontentloaded", timeout: 240_000 }));
  const cont = page.locator('[data-guide="posx-login-continue"]');
  const sso = page.locator('[data-guide="posx-login-sso"] button', { hasText: "เข้าสู่ระบบ" });
  await Promise.race([cont.waitFor({ timeout: 240_000 }), sso.waitFor({ timeout: 240_000 })]);
  if (await sso.count()) { await sso.first().click(); await page.waitForURL((u: URL) => u.pathname !== "/pos", { timeout: 60_000 }).catch(() => {}); }
  // สาขา UAT (เฉพาะในเบราว์เซอร์ทดสอบนี้)
  await page.goto(`${BASE}/pos/sell`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  const sw = page.locator('button[title="เลือก/สลับสาขา"]');
  if (await sw.first().waitFor({ timeout: 30_000 }).then(() => true).catch(() => false)) {
    await sw.first().click();
    const uat = page.locator("button", { hasText: /UAT/i });
    if (await uat.first().waitFor({ timeout: 10_000 }).then(() => true).catch(() => false)) await uat.first().click();
    else await page.keyboard.press("Escape");
  }
  await sleep(1500);
  const ses = await page.evaluate("JSON.parse(localStorage.getItem('shdpos.session')||'{}').state");
  return { employee: !!ses?.employee, branchId: ses?.branchId ?? null };
}

async function waitStep(page: Any, step: number, timeout = 25_000) {
  const t0 = Date.now(); let info: Any = null;
  while (Date.now() - t0 < timeout) {
    info = await page.evaluate("window.__gaudit && window.__gaudit.stepInfo()").catch(() => null);
    if (info && info.step === step) return info;
    await sleep(200);
  }
  return info;
}
/** รอให้ engine หาจุดเสร็จ (เจอแล้วกรอบนิ่ง หรือแจ้งว่าหาไม่เจอ) */
async function settle(page: Any, target: string | undefined, step: number) {
  if (!target) { await sleep(300); return; }
  const t0 = Date.now(); let prev: Any = null, stable = 0;
  while (Date.now() - t0 < (prev ? 7_000 : 45_000)) {
    const r: Any = await page.evaluate(`(() => { const i = window.__gaudit.stepInfo(); return { i, s: window.__gaudit.spot() }; })()`).catch(() => null);
    if (r?.i && r.i.step !== step) return;
    if (r?.i?.state === "missing") return;
    if (r?.s) {
      if (prev && Math.abs(prev.x - r.s.x) < 0.6 && Math.abs(prev.y - r.s.y) < 0.6 && Math.abs(prev.w - r.s.w) < 0.6 && Math.abs(prev.h - r.s.h) < 0.6) { if (++stable >= 2) { await sleep(700); return; } } else stable = 0;
      prev = r.s;
    }
    await sleep(150);
  }
}

async function auditTopic(page: Any, topic: GuideTopic, vp: string): Promise<StepResult[]> {
  const out: StepResult[] = [];
  // เริ่มบทแบบไม่รีโหลดหน้า (dev hook ของ GuideHost) — หน้าร้านไม่ต้องเตรียมข้อมูลใหม่ทุกบท · ไม่มี hook → เปิดลิงก์ ?guide=
  const soft = await page.evaluate(`typeof window.__guideStart === "function" && window.__guideStart(${JSON.stringify(topic.id)})`).catch(() => false);
  if (!soft) await page.goto(BASE + withGuide(topic.start, topic.id), { waitUntil: "domcontentloaded", timeout: 120_000 }).catch(() => {});
  for (let i = 0; i < topic.steps.length; i++) {
    const s = topic.steps[i]; const t0 = Date.now();
    let info = await waitStep(page, i);
    // หน้าแรกของบทยัง compile/โหลดอยู่ (dev) → เปิดลิงก์ ?guide= ซ้ำอีกครั้ง
    if (i === 0 && (!info || info.step !== 0)) { await page.goto(BASE + withGuide(topic.start, topic.id), { waitUntil: "domcontentloaded", timeout: 120_000 }).catch(() => {}); info = await waitStep(page, 0, 40_000); }
    const res: StepResult = { topic: topic.id, step: i + 1, target: s.target, path: s.path, kind: s.target ? "target" : "none", status: "pass", reasons: [] };
    if (!info || info.step !== i) { res.status = "fail"; res.reasons.push(`card-not-on-step(${info ? info.step + 1 : "none"})`); out.push(res); await shot(page, res, vp); break; }
    await settle(page, s.target, i);
    const m: Any = await page.evaluate(`window.__gaudit.measure(${JSON.stringify(s.target ?? null)}, 8)`).catch((e: Error) => ({ err: String(e) }));
    res.url = m?.url;
    if (!s.target) res.status = "none";
    else {
      Object.assign(res, { iou: m.iou, off: m.off, count: m.count, shown: m.shown, visFrac: m.visFrac, clipBy: m.clipBy, occluded: m.occluded });
      if (m.info?.state === "missing" || !m.count) res.reasons.push(m.count ? "engine-missing" : "no-element-in-dom");
      else {
        if (!m.shown) res.reasons.push("not-visible(size0/display:none)");
        if (m.hidden) res.reasons.push("style-hidden");
        if (m.visFrac != null && m.visFrac < 0.5) res.reasons.push(`offscreen/clipped(${m.visFrac}${m.clipBy ? " by " + m.clipBy : ""})`);
        if (!m.spot) res.reasons.push("no-spotlight");
        else if ((m.iou ?? 0) < IOU_MIN) res.reasons.push(`misaligned(iou ${m.iou} off ${JSON.stringify(m.off)})`);
        if (m.occluded && m.occluded !== "guide-card") res.reasons.push(`occluded-by(${m.occluded})`);
        if (m.occluded === "guide-card") res.reasons.push("covered-by-guide-card");
        if (m.shown > 1) res.reasons.push(`duplicate(${m.shown} visible)`);
        // ติดตามตอนเลื่อน: เลื่อนกล่องที่ห่ออยู่ 80px แล้ววัดใหม่หลัง 120ms
        if (m.spot && (m.iou ?? 0) >= IOU_MIN) {
          const moved = await page.evaluate(`window.__gaudit.nudge(${JSON.stringify(s.target)}, 80)`).catch(() => false);
          if (moved) {
            await sleep(120);
            const m2: Any = await page.evaluate(`window.__gaudit.measure(${JSON.stringify(s.target)}, 8)`).catch(() => null);
            res.trackIou = m2?.iou;
            await page.evaluate(`window.__gaudit.unnudge(${JSON.stringify(s.target)}, ${Number(moved)})`).catch(() => {});
            if ((m2?.iou ?? 0) < IOU_MIN) res.reasons.push(`lags-on-scroll(iou ${m2?.iou})`);
            await sleep(250);
          }
        }
      }
      // ข้อที่นับว่า "ไม่ผ่าน": หาไม่เจอ/มองไม่เห็น/กรอบไม่ตรง/ถูกบัง (ซ้ำ + ช้าตอนเลื่อน + กล่องคู่มือทับ = เตือน)
      const hard = res.reasons.filter((r) => !/^duplicate|^lags-on-scroll|^covered-by-guide-card/.test(r));
      res.status = hard.length ? "fail" : "pass";
      // จุดที่ต้องมีข้อมูลจริง (เช่น ใบโอนที่รอรับ) แต่ขั้นนั้นมี "ตัวอย่างหน้าจอ" ให้ดูแทน = ไม่นับว่าพัง (คู่มือแสดงตัวอย่าง)
      if (res.status === "fail" && s.demo && hard.every((r) => /^engine-missing|^no-element-in-dom/.test(r))) res.status = "demo" as StepResult["status"];
    }
    res.ms = Date.now() - t0;
    if (res.status === "fail" || res.reasons.length) await shot(page, res, vp);
    out.push(res);
    if (i < topic.steps.length - 1) {
      const ok = await page.evaluate("window.__gaudit.clickNext()").catch(() => false);
      if (!ok) { out.push({ topic: topic.id, step: i + 2, kind: "?", status: "fail", reasons: ["cannot-press-next"] }); break; }
    }
  }
  // ออกจากคู่มือ (ไม่กดเสร็จสิ้น → ไม่เปิดข้อสอบ/ไม่บันทึกความคืบหน้า)
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(`(() => { try { const k='shdpos.guide'; const v=JSON.parse(localStorage.getItem(k)||'{}'); if (v.state) { v.state.topicId=null; v.state.step=0; localStorage.setItem(k, JSON.stringify(v)); } } catch (e) {} })()`).catch(() => {});
  return out;
}
async function shot(page: Any, r: StepResult, vp: string) {
  const dir = path.join(OUT, "shots", vp); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${r.topic}-${r.step}.png`);
  await page.screenshot({ path: f, timeout: 15_000 }).catch(() => {});
  r.shot = f;
}

function pick(): GuideTopic[] {
  let list = GUIDE_TOPICS;
  if (ONLY) list = list.filter((t) => ONLY.includes(t.id));
  if (GROUP) list = list.filter((t) => t.group === GROUP);
  if (LIMIT) list = list.slice(0, LIMIT);
  return list;
}
const isPos = (t: GuideTopic) => t.start.startsWith("/pos") || t.group === "pos";

async function runViewport(browser: Any, vp: keyof typeof VIEWPORTS, topics: GuideTopic[]) {
  const results: StepResult[] = []; const jl = path.join(OUT, `results-${vp}.jsonl`);
  // --resume: ใช้ผลเดิมของเรื่องที่ตรวจแล้ว (ตรวจต่อจากที่ค้าง)
  if (process.argv.includes("--resume") && fs.existsSync(jl)) for (const l of fs.readFileSync(jl, "utf8").split("\n").filter(Boolean)) results.push(JSON.parse(l));
  else if (fs.existsSync(jl)) fs.unlinkSync(jl);
  const doneIds = new Set(results.map((r) => r.topic));
  const queue = topics.filter((t) => !doneIds.has(t.id)); let done = doneIds.size;
  const worker = async (w: number) => {
    const ctx = await newContext(browser, vp); const page = await ctx.newPage();
    // beforeunload (ออกจากหน้าที่ยังไม่บันทึก) = ยอมออก · confirm/prompt อื่น = ยกเลิก (ไม่ทำอะไรจริง)
    page.on("dialog", (d: Any) => (d.type() === "beforeunload" ? d.accept() : d.dismiss()).catch(() => {}));
    page.on("popup", (p: Any) => p.close().catch(() => {}));
    // เก็บข้อผิดพลาดของหน้าเว็บ (เช่น error ของคู่มือเอง) ไว้ดูประกอบ
    page.on("pageerror", (e: Error) => fs.appendFileSync(path.join(OUT, `pageerrors-${vp}.log`), `${new Date().toISOString()} ${page.url()} ${e.message}\n${(e.stack ?? "").split("\n").slice(0, 4).join("\n")}\n`));
    const lg = await login(page);
    console.log(`[${vp}#${w}] login employee=${lg.employee} branch=${lg.branchId ?? "-"}`);
    while (queue.length) {
      const t = queue.shift()!;
      // ล็อกอินหลุด (เช่น บทที่สอนปุ่มออกจากระบบ) → ล็อกอินใหม่
      const ses: Any = await page.evaluate("JSON.parse(localStorage.getItem('shdpos.session')||'{}').state").catch(() => null);
      if (!ses?.employee || !ses?.branchId) await login(page).catch(() => {});
      let r: StepResult[] = []; const t1 = Date.now();
      try { r = await Promise.race([auditTopic(page, t, vp), sleep(240_000).then(() => { throw new Error("topic-timeout"); })]) as StepResult[]; }
      catch (e) { r = [{ topic: t.id, step: 0, kind: "?", status: "fail", reasons: [String((e as Error).message)] }]; await page.goto(`${BASE}/admin`).catch(() => {}); }
      results.push(...r); done++;
      fs.appendFileSync(jl, r.map((x) => JSON.stringify(x)).join("\n") + "\n");
      const f = r.filter((x) => x.status === "fail").length;
      console.log(`[${vp}#${w}] ${done}/${topics.length} ${t.id}: ${r.length} ขั้น · ไม่ผ่าน ${f} · ${((Date.now() - t1) / 1000).toFixed(0)}s`);
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i + 1)));
  const order = new Map(GUIDE_TOPICS.map((t, i) => [t.id, i]));
  results.sort((a, b) => (order.get(a.topic)! - order.get(b.topic)!) || a.step - b.step);
  fs.writeFileSync(path.join(OUT, `results-${vp}.json`), JSON.stringify(results, null, 1));
  return results;
}

function summarize(vp: string, rs: StepResult[], topics: GuideTopic[]) {
  const tgt = rs.filter((r) => r.kind === "target");
  const pass = tgt.filter((r) => r.status === "pass").length, demo = tgt.filter((r) => r.status === "demo").length;
  const byReason: Record<string, number> = {};
  for (const r of tgt) for (const x of r.reasons) { const k = x.replace(/\(.*$/, ""); byReason[k] = (byReason[k] ?? 0) + 1; }
  const topicFail = new Set(rs.filter((r) => r.status === "fail").map((r) => r.topic));
  return [
    `## ${vp}`,
    `- เรื่อง: ${topics.length} · ขั้นทั้งหมด ${rs.length} · ขั้นที่ชี้จุด ${tgt.length} · ผ่าน ${pass} (${tgt.length ? ((pass / tgt.length) * 100).toFixed(1) : "0"}%) · ต้องมีข้อมูลจริง (แสดงตัวอย่างแทน) ${demo} · ไม่ผ่าน ${tgt.length - pass - demo}`,
    `- เรื่องที่ผ่านทุกขั้น: ${topics.length - topicFail.size}/${topics.length}`,
    `- เหตุผล: ${Object.entries(byReason).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}`,
    "", "| เรื่อง | ขั้น | จุด | เหตุผล | รูป |", "|---|---|---|---|---|",
    ...rs.filter((r) => r.status === "fail").map((r) => `| ${r.topic} | ${r.step} | ${r.target ?? ""} | ${r.reasons.join("; ")} | ${r.shot ?? ""} |`),
    "",
  ].join("\n");
}

(async () => {
  if (!EMAIL || !process.env.SSO_SESSION_SECRET) throw new Error("ต้องรันด้วย --env-file=.env.local (SSO_SESSION_SECRET + NEXT_PUBLIC_SUPERADMIN_EMAILS)");
  fs.mkdirSync(OUT, { recursive: true });
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true, args: ["--mute-audio", "--autoplay-policy=user-gesture-required"] });
  const all = pick(); const md: string[] = [`# Guide runtime audit · ${new Date().toISOString()} · mode ${MODE}`, ""];
  try {
    for (const vp of (VP === "both" ? ["desktop", "phone"] : [VP]) as (keyof typeof VIEWPORTS)[]) {
      const topics = vp === "phone" ? all.filter(isPos) : all;
      console.log(`▶ ${vp}: ${topics.length} เรื่อง`);
      const rs = await runViewport(browser, vp, topics);
      md.push(summarize(vp, rs, topics));
      fs.writeFileSync(path.join(OUT, "summary.md"), md.join("\n"));
    }
  } finally {
    md.push("## คำขอเขียนที่ถูกกัน", ...Object.entries(blocked).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `- ${k}: ${v}`));
    fs.writeFileSync(path.join(OUT, "summary.md"), md.join("\n"));
    await browser.close();
  }
  console.log(`✓ เสร็จ → ${path.join(OUT, "summary.md")}`);
})().catch((e) => { console.error("✕", e); process.exit(1); });
