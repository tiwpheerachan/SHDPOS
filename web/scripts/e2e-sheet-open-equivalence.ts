// =====================================================================
// E2E ความแม่นยำ "เปิดใน Excel ของแอป" — ไฟล์ที่ดาวน์โหลดจากรายงาน = ชีตในแอป = ไฟล์ .xlsx ที่ดาวน์โหลดจากชีต (ทุกช่อง)
//   รัน: PW_CORE=<path playwright-core> npx tsx --env-file=.env.local scripts/e2e-sheet-open-equivalence.ts [แหล่ง,...]
//   ใช้ Chrome ในเครื่อง · เซิร์ฟเวอร์ dev ที่ :3100 · ผู้ใช้ = superadmin คนแรกใน NEXT_PUBLIC_SUPERADMIN_EMAILS
//   แต่ละแหล่งรายงาน: กดปุ่ม Excel/CSV ของหน้า (ไฟล์จริง) → กด "เปิดใน Excel ของแอป" (เกินขีดจำกัด = เปิดแถวแรก)
//     → ข้อมูลชีตที่บันทึก (GET ?id) → กด .xlsx ในชีต (ไฟล์จริง) → อ่านกลับด้วย exceljs
//   เทียบ: (ก) ไฟล์รายงาน (.xls/.csv) ↔ ชีต: ค่าทุกช่อง (ข้อความตรงตัว · ตัวเลข/วันที่ = ค่าเดียวกันหลังแปลง)
//          (ข) .xlsx จากชีต ↔ ชีต: ค่า + ชนิด (ข้อความ/ตัวเลข/วันที่/จริงเท็จ) + รูปแบบตัวเลข (numFmt) ทุกช่อง
//          (ค) หน้าแก้ใช้ชีตที่ประกอบในเครื่องเมื่อ hash ตรงกับเซิร์ฟเวอร์ (ไม่โหลดทั้งไฟล์ซ้ำ)
//   ระหว่างทดสอบ: บล็อกคำขอที่ไม่ใช่ GET ทั้งหมด ยกเว้นสร้างชีต (บังคับชื่อ [TEST]) / presence / pos-data / การแก้ชีต [TEST]
//   จบ: ลบชีต [TEST] ที่สร้าง (ตรวจซ้ำว่าไม่เหลือ)
// =====================================================================
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { addr, parseDateText, type Cell, type Workbook } from "../src/lib/sheets/model";
import { parseLooseDateTime } from "../src/lib/sheets/table-types";

const BASE = process.env.BASE || "http://localhost:3100";
const EMAIL = (process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS || "").split(",")[0].trim();
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), "sheet-eq-"));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const NUMFMT_OUT: Record<string, string | undefined> = { general: undefined, number: "#,##0.00", int: "#,##0", percent: "0.00%", thb: '"฿"#,##0.00', date: "yyyy-mm-dd", datetime: "yyyy-mm-dd hh:mm", time: "hh:mm:ss", text: "@" };
const EPOCH = Date.UTC(1899, 11, 30);

type Src = { id: string; name: string; url: string; prep?: (p: J) => Promise<void>; open: (p: J) => J; dl?: (p: J) => J };
const sibDl = (open: J) => open.locator("xpath=preceding-sibling::button[1]");
const SOURCES: Src[] = [
  { id: "sales_bills", name: "ยอดขาย 30 วัน · ต่อบิล", url: "/admin/sales?tab=bills", open: (p) => p.locator('[data-guide="sales-sheet-excel"] ~ [data-guide="open-in-sheet"]').first(), dl: (p) => p.locator('[data-guide="sales-sheet-excel"]').first() },
  { id: "sales_lines", name: "ยอดขาย 30 วัน · ต่อรายการสินค้า", url: "/admin/sales?tab=bills", prep: async (p) => { await p.locator('[data-guide="sales-sheet-mode"] button', { hasText: "ต่อรายการสินค้า" }).first().click(); await sleep(3000); }, open: (p) => p.locator('[data-guide="sales-sheet-excel"] ~ [data-guide="open-in-sheet"]').first(), dl: (p) => p.locator('[data-guide="sales-sheet-excel"]').first() },
  { id: "coupons", name: "คูปอง/โปร · การใช้งาน", url: "/admin/campaigns", prep: async (p) => { await p.locator('[data-guide="promo-tab-usage"]').first().click(); await sleep(4000); }, open: (p) => p.locator('[data-guide="promo-usage-export"] ~ [data-guide="open-in-sheet"]').first(), dl: (p) => p.locator('[data-guide="promo-usage-export"]').first() },
  { id: "finance_ledger", name: "การเงิน · รายการรับเงิน", url: "/admin/finance?fv=table&ft=ledger", open: (p) => p.locator('[data-guide="fin-table-excel"] ~ [data-guide="open-in-sheet"]').first(), dl: (p) => p.locator('[data-guide="fin-table-excel"]').first() },
  { id: "returns", name: "คืน/เปลี่ยนสินค้า", url: "/admin/returns", open: (p) => p.locator('[data-guide="share-open-sheet"]').first(), dl: (p) => p.locator('[data-guide="share-excel"]').first() },
  { id: "commission_lines", name: "ค่าคอม · บรรทัดบิล", url: "/admin/commission", prep: async (p) => {
    const brands: J = await p.evaluate(async () => (await fetch("/api/admin/commission/explore?view=brands", { cache: "no-store" })).json());
    const b = [...(brands.brands ?? [])].sort((x: J, y: J) => (y.lines ?? y.commission ?? 0) - (x.lines ?? x.commission ?? 0))[0];
    if (!b) throw Error("ไม่มีแบรนด์ที่มีค่าคอม");
    await p.goto(`${BASE}/admin/commission?brand=${b.brand_id}`, { waitUntil: "domcontentloaded" });
    await p.locator('[data-guide="commission-lines-btn"]').first().click({ timeout: 120_000 }); await sleep(5000);
  }, open: (p) => p.locator('[data-guide="commission-lines"] [data-guide="open-in-sheet"]').first(), dl: (p) => sibDl(p.locator('[data-guide="commission-lines"] [data-guide="open-in-sheet"]').first()) },
  { id: "stock_movement", name: "ความเคลื่อนไหวสต๊อก (CSV)", url: "/admin/movement", prep: async (p) => { await p.locator('[data-guide="sys-move-scope"] button').last().click(); await p.locator('[data-guide="sys-move-range"] button').last().click(); await sleep(1500); }, open: (p) => p.locator('[data-guide="open-in-sheet"]').first(), dl: (p) => sibDl(p.locator('[data-guide="open-in-sheet"]').first()) },
  { id: "catalog", name: "แคตตาล็อกสินค้า", url: "/admin/products?tab=products", open: (p) => p.locator('[data-guide="open-in-sheet"]').first(), dl: (p) => sibDl(p.locator('[data-guide="open-in-sheet"]').first()) },
];

// ── อ่านไฟล์รายงาน ──
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function parseXlsHtml(html: string): string[][] {
  const body = html.replace(/<caption[\s\S]*?<\/caption>/i, "");
  const rows: string[][] = [];
  for (const m of body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) rows.push([...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((x) => unesc(x[1])));
  return rows;
}
function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, ""); const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

// ── เทียบ ──
type Res = { cells: number; mismatch: number; samples: string[] };
const miss = (r: Res, m: string) => { r.mismatch++; if (r.samples.length < 6) r.samples.push(m); };
/** ข้อความในไฟล์รายงาน (T) ↔ ช่องในชีต (c) */
function sameAsText(T: string, c: Cell | undefined): boolean {
  if (T === "") return !c || c.v == null || c.v === "";
  if (!c) return false;
  if (typeof c.v === "string") return c.v === T || c.v === T.trim() || (!!c.ppl && c.v === T.trim().slice(0, 120));
  if (typeof c.v === "boolean") return String(c.v) === T;
  if (typeof c.v === "number") {
    if (c.fmt === "date" || c.fmt === "datetime") { const p = parseLooseDateTime(T); const d = p?.v ?? parseDateText(T); return d != null && Math.abs(d - c.v) < 1e-9; }
    if (c.fmt === "percent") return /%$/.test(T.trim()) && Math.abs(Number(T.trim().slice(0, -1).replace(/,/g, "")) / 100 - c.v) < 1e-12;
    const n = Number(T.trim().replace(/^฿|บาท$/g, "").replace(/,/g, "").trim());
    return Number.isFinite(n) && n === c.v;
  }
  return false;
}
function compareReport(grid: string[][], wb: Workbook): Res & { fileRows: number; sheetRows: number } {
  const sh = wb.sheets[0]; const r: Res & { fileRows: number; sheetRows: number } = { cells: 0, mismatch: 0, samples: [], fileRows: grid.length - 1, sheetRows: 0 };
  let maxR = 0; for (const k of Object.keys(sh.cells)) { const m = /\d+$/.exec(k)!; maxR = Math.max(maxR, Number(m[0]) - 1); }
  r.sheetRows = maxR;
  const n = Math.min(grid.length, maxR + 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < grid[0].length; j++) {
    const T = grid[i][j] ?? "", c = sh.cells[addr(i, j)];
    r.cells++;
    if (!sameAsText(T, c)) miss(r, `${addr(i, j)} ไฟล์=${JSON.stringify(T)} ชีต=${JSON.stringify(c ?? null)}`);
  }
  // ไม่มีช่องเกินในชีต (นอกตารางของไฟล์)
  for (const k of Object.keys(sh.cells)) { const m = /^([A-Z]+)(\d+)$/.exec(k)!; const ci = m[1].split("").reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; if (ci >= (grid[0]?.length ?? 0)) miss(r, `ช่องเกิน ${k}`); }
  return r;
}
async function compareXlsx(file: string, wb: Workbook): Promise<Res & { types: Record<string, number> }> {
  const x = new ExcelJS.Workbook(); await x.xlsx.readFile(file);
  const ws = x.worksheets[0], sh = wb.sheets[0];
  const r: Res & { types: Record<string, number> } = { cells: 0, mismatch: 0, samples: [], types: {} };
  for (const [k, c] of Object.entries(sh.cells)) {
    r.cells++;
    const xc = ws.getCell(k); const v = xc.value as unknown;
    const isDate = (c.fmt === "date" || c.fmt === "datetime") && typeof c.v === "number";
    const t = isDate ? "date" : typeof c.v; r.types[t] = (r.types[t] ?? 0) + 1;
    let ok: boolean;
    if (isDate) ok = v instanceof Date && Math.abs((v.getTime() - EPOCH) / 86_400_000 - (c.v as number)) < 1 / 86_400_000;
    else if (c.v == null) ok = v == null;
    else ok = v === c.v;
    if (!ok) miss(r, `${k} ค่า: ชีต=${JSON.stringify(c.v)} xlsx=${JSON.stringify(v)}`);
    const want = c.nf ?? (c.fmt ? NUMFMT_OUT[c.fmt] : undefined), got = xc.numFmt && xc.numFmt !== "General" ? xc.numFmt : undefined;
    if (want !== got) miss(r, `${k} numFmt: ชีต=${want} xlsx=${got}`);
  }
  ws.eachRow({ includeEmpty: false }, (row) => row.eachCell({ includeEmpty: false }, (cell) => { if (cell.value != null && cell.value !== "" && !sh.cells[cell.address]) miss(r, `xlsx มีช่องเกิน ${cell.address}`); }));
  return r;
}

(async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { chromium } = require(process.env.PW_CORE!);
  const only = (process.argv[2] || "").split(",").filter(Boolean);
  const created: string[] = [], blocked: string[] = [];
  let fails = 0;
  const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const report: J[] = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "th-TH", acceptDownloads: true });
    await ctx.addCookies([{ name: SSO_COOKIE, value: signSession({ email: EMAIL, union_id: `eq-${EMAIL}`, name: "Equivalence test" } as never).value, domain: new URL(BASE).hostname, path: "/" }]);
    await ctx.route("**/*", async (route: J) => {
      const req = route.request(), m = req.method(), p = new URL(req.url()).pathname;
      if (m === "GET" || m === "HEAD" || m === "OPTIONS" || p.startsWith("/_next") || /presence|pos-data|\/api\/pos\/data/.test(p)) return route.continue();
      if (p === "/api/admin/sheets") {
        const enc = (req.headers()["content-encoding"] || "").toLowerCase(), buf: Buffer = req.postDataBuffer() ?? Buffer.alloc(0);
        let j: J; try { j = JSON.parse((enc === "gzip" ? zlib.gunzipSync(buf) : buf).toString("utf8")); } catch { blocked.push(`${m} ${p}`); return route.abort(); }
        if (j.action === "create") { if (!String(j.title).startsWith("[TEST]")) j.title = `[TEST] ${j.title}`; const out = Buffer.from(JSON.stringify(j)); return route.continue({ postData: enc === "gzip" ? zlib.gzipSync(out) : out }); }
      }
      // การแก้ร่วม/ตรวจของชีต [TEST] ที่เปิดอยู่ (ชีตเดียวที่หน้านี้เปิดได้)
      if (p === "/api/admin/sheets/ops" || p === "/api/admin/sheets/preview") return route.continue();
      blocked.push(`${m} ${p}`); return route.abort();
    });
    const page = await ctx.newPage(); page.setDefaultTimeout(240_000); page.setDefaultNavigationTimeout(240_000);
    page.on("response", async (r: J) => { if (r.request().method() === "POST" && new URL(r.url()).pathname === "/api/admin/sheets") { try { const j = await r.json(); if (j?.id) created.push(j.id); } catch { /* */ } } });
    await page.goto(`${BASE}/pos`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).first().click({ timeout: 180_000 }); await sleep(3000);

    for (const s of SOURCES) {
      if (only.length && !only.includes(s.id)) continue;
      console.log(`\n■ ${s.name}`);
      try {
        await page.goto(`${BASE}${s.url}`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector('[data-guide="open-in-sheet"], [data-guide="share-open-sheet"]', { timeout: 240_000 }).catch(() => undefined);
        await sleep(6000);
        if (s.prep) await s.prep(page);
        const open = s.open(page); await open.waitFor({ state: "visible" });
        await page.waitForFunction((el: HTMLButtonElement) => !el.disabled, await open.elementHandle(), { timeout: 120_000 });
        // (1) ไฟล์รายงาน
        const [d1] = await Promise.all([page.waitForEvent("download", { timeout: 240_000 }), s.dl!(page).click()]);
        const f1 = path.join(OUT, `${s.id}-${d1.suggestedFilename()}`); await d1.saveAs(f1);
        const raw = fs.readFileSync(f1, "utf8");
        const grid = /\.csv$/i.test(f1) ? parseCsv(raw) : parseXlsHtml(raw);
        // (2) เปิดในแอป
        const w = { on: true, hashUsed: true };
        const onReq = (rq: J) => { if (w.on && rq.method() === "GET" && /\/api\/admin\/sheets(\/ops)?\?id=/.test(rq.url())) w.hashUsed = false; };
        page.on("request", onReq);
        await open.click();
        const dlg = page.locator('[data-guide="sheet-limit-actions"] button', { hasText: /แถวแรก/ });
        await Promise.race([page.waitForURL(/\/admin\/sheets\/[0-9a-f-]{36}/), dlg.waitFor({ state: "visible" }).then(() => dlg.click())]);
        await page.waitForURL(/\/admin\/sheets\/[0-9a-f-]{36}/);
        const id = /sheets\/([0-9a-f-]{36})/.exec(page.url())![1];
        await page.waitForFunction(() => /บันทึกแล้ว|Saved/.test(document.querySelector('[data-guide="sheet-collab-status"]')?.textContent ?? ""));
        await sleep(1500); w.on = false; page.off("request", onReq);
        const hashUsed = w.hashUsed;
        const sheet: J = await page.evaluate(async (sid: string) => (await fetch(`/api/admin/sheets?id=${sid}`, { cache: "no-store" })).json(), id);
        const wb = sheet.sheet.data as Workbook;
        // (3) .xlsx จากชีต
        const [d2] = await Promise.all([page.waitForEvent("download", { timeout: 120_000 }), page.locator('[data-guide="sheet-download"]').click()]);
        const f2 = path.join(OUT, `${s.id}-sheet.xlsx`); await d2.saveAs(f2);
        const a = compareReport(grid, wb), b = await compareXlsx(f2, wb);
        const ev = await sb.from("app_sheet_events").select("detail").eq("sheet_id", id).eq("kind", "created").maybeSingle();
        const refs = (ev.data?.detail as J)?.refs ?? null;
        const ok = a.mismatch === 0 && b.mismatch === 0 && a.sheetRows <= a.fileRows && a.sheetRows > 0;
        if (!ok) fails++;
        console.log(`  ${ok ? "✓" : "✕"} ไฟล์รายงาน ${a.fileRows} แถว → ชีต ${a.sheetRows} แถว · เทียบ ${a.cells} ช่อง ต่าง ${a.mismatch} · .xlsx เทียบ ${b.cells} ช่อง ต่าง ${b.mismatch} ${JSON.stringify(b.types)} · refs ${JSON.stringify(refs)} · ใช้ชีตในเครื่อง(hash) ${hashUsed}`);
        for (const x of [...a.samples, ...b.samples]) console.log(`     ${x}`);
        report.push({ id: s.id, name: s.name, fileRows: a.fileRows, sheetRows: a.sheetRows, reportCells: a.cells, reportMismatch: a.mismatch, xlsxCells: b.cells, xlsxMismatch: b.mismatch, types: b.types, refs, hashUsed, sheetId: id, cols: wb.sheets[0].colTypes });
      } catch (e) { fails++; console.error(`  ✕ ${s.id}:`, e instanceof Error ? e.message : e); report.push({ id: s.id, error: String(e) }); }
    }
  } finally {
    await browser.close();
    if (process.env.REPORT_JSON) fs.writeFileSync(process.env.REPORT_JSON, JSON.stringify(report, null, 1));
    // ลบชีต [TEST] ที่สร้าง (ตรวจชื่อก่อนลบ — ไม่แตะไฟล์อื่น)
    if (created.length) { const d = await sb.from("app_sheets").delete().in("id", created).like("title", "[TEST]%").select("id"); console.log(`\nลบชีตทดสอบ ${d.data?.length ?? 0}/${created.length}`); }
    const left = await sb.from("app_sheets").select("id", { count: "exact", head: true }).in("id", created.length ? created : ["00000000-0000-0000-0000-000000000000"]);
    console.log(`เหลือ ${left.count ?? 0} · บล็อก ${[...new Set(blocked)].join(", ") || "-"} · ไฟล์ ${OUT}`);
    console.log(fails ? `\n✕ ไม่ผ่าน ${fails}` : "\n✓ ผ่านทั้งหมด");
    process.exit(fails ? 1 : 0);
  }
})();
