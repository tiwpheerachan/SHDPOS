// =====================================================================
// ใบเสร็จที่พิมพ์ = ภาพของ <ReceiptPaper> ตัวเดียวกับหน้าออกแบบ (/admin/receipts) และใบเสร็จบนจอ
//   → ตั้งค่าที่หลังบ้านแล้ว จอ/สลิป/พิมพ์ซ้ำ/ตัวอย่างในตั้งค่า ออกมาเหมือนกันโดยโครงสร้าง ไม่ต้องดูแลสองหน้าตา
//   ดึงแม่แบบล่าสุดก่อนพิมพ์ทุกครั้ง (รอไม่เกิน 2.5 วิ · ออฟไลน์ = ที่จำไว้) · ล้มเหลว = ผู้เรียกใช้สลิปข้อความเดิม
// =====================================================================
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { ReceiptPaper } from "@/components/receipt-paper";
import { mergeReceipt } from "../receipt-template";
import { cachedBranchReceipt, loadBranchReceipt } from "../receipt-template-client";
import { db } from "../offline/db";
import type { ReceiptContext } from "./receipt";

const PAPER_W = { 576: 300, 384: 230 } as const; // ความกว้างบนจอ (px) — เท่ากับตัวอย่าง 80/58 มม. ในหน้าออกแบบ
const personName = (e?: { nickname?: string | null; first_name?: string | null } | null) => e?.nickname || e?.first_name || null;

/** โลโก้สี/เทา → จุดขาวดำแบบไล่เฉด (Floyd–Steinberg) เพราะเครื่องพิมพ์ความร้อนมีแค่ดำ/ขาว */
function dither(c: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }) {
  const x = Math.max(0, Math.floor(r.x)), y = Math.max(0, Math.floor(r.y)), w = Math.min(c.width - x, Math.ceil(r.w)), h = Math.min(c.height - y, Math.ceil(r.h));
  if (w <= 0 || h <= 0) return;
  const g = c.getContext("2d")!, im = g.getImageData(x, y, w, h), d = im.data, lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3] / 255; lum[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) * a + 255 * (1 - a); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, v = lum[k] < 128 ? 0 : 255, e = lum[k] - v;
    d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = v; d[k * 4 + 3] = 255;
    if (i + 1 < w) lum[k + 1] += (e * 7) / 16;
    if (j + 1 < h) { if (i > 0) lum[k + w - 1] += (e * 3) / 16; lum[k + w] += (e * 5) / 16; if (i + 1 < w) lum[k + w + 1] += e / 16; }
  }
  g.putImageData(im, x, y);
}

export async function renderPaperCanvas(ctx: ReceiptContext, widthPx: number): Promise<HTMLCanvasElement> {
  const branchId = ctx.branch?.id ?? null;
  const rec = branchId ? await Promise.race([loadBranchReceipt(branchId), new Promise<null>((r) => setTimeout(() => r(null), 2500))]) ?? cachedBranchReceipt(branchId) : null;
  const tpl = rec?.template ?? ctx.template ?? mergeReceipt({ company_name: ctx.company.name_th, tax_id: ctx.company.tax_id, company_address: ctx.company.address ?? "", company_phone: ctx.company.phone ?? "" }, null);
  // พิมพ์ซ้ำ: ชื่อแคชเชียร์/ผู้ขายต้องเป็นของบิลเดิม ไม่ใช่คนที่กดพิมพ์
  const person = async (id?: string | null) => (id ? personName(await db().employees.get(id).catch(() => undefined)) : null);
  const [cashier, salesperson] = await Promise.all([person(ctx.order.cashier_id), person(ctx.order.salesperson_id)]);

  const css = PAPER_W[widthPx <= 384 ? 384 : 576], scale = widthPx / css;
  const host = document.createElement("div");
  host.className = "rp-print";
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${css}px;background:#fff`;
  // ความร้อนพิมพ์สีเทาไม่ขึ้น → ตัวอักษรดำล้วน (ขนาด/ตำแหน่งเหมือนบนจอทุกอย่าง)
  const style = document.createElement("style");
  style.textContent = ".rp-print *{color:#000!important;border-color:#000!important}.rp-print .rp-tag{background:#000!important;color:#fff!important}.rp-print>div>div{box-shadow:none!important;border-radius:0!important;max-width:none!important}body>div>img[src^='data:image/gif']{display:inline!important}"; // บรรทัดท้าย: html2canvas วัดเส้นฐานตัวอักษรด้วย <img> — Tailwind ทำให้เป็น block แล้วตัวหนังสือเลื่อนลง
  const mount = document.createElement("div");
  host.append(style, mount);
  document.body.appendChild(host);
  const root = createRoot(mount);
  try {
    flushSync(() => root.render(
      <ReceiptPaper tpl={tpl} logoUrl={rec?.logo_url} companyLogoUrl={rec?.company_logo_url} order={ctx.order} branch={ctx.branch}
        cashier={cashier ?? personName(ctx.cashier)} salesperson={salesperson ?? personName(ctx.salesperson)} qrValue={ctx.docUrl}
        temporary={ctx.temporary} copyLabel={ctx.copyLabel} footerNote={ctx.footerNote} lineNote={ctx.lineNote} />,
    ));
    const imgs = [...mount.querySelectorAll("img")];
    await Promise.all([document.fonts?.ready, ...imgs.map((i) => i.complete ? null : new Promise<void>((r) => { i.onload = i.onerror = () => r(); setTimeout(r, 3000); }))]);
    const html2canvas = (await import("html2canvas")).default;
    const c = await html2canvas(mount, { scale, useCORS: true, backgroundColor: "#ffffff", logging: false, windowWidth: document.documentElement.clientWidth });
    // วัดตำแหน่งโลโก้หลังวาดเสร็จ — เน็ตช้าโลโก้อาจเพิ่งโหลดเสร็จระหว่างวาด
    const box = mount.getBoundingClientRect();
    const logos = imgs.map((i) => i.getBoundingClientRect()).map((r) => ({ x: (r.left - box.left) * scale, y: (r.top - box.top) * scale, w: r.width * scale, h: r.height * scale }));
    const out = document.createElement("canvas"); // ปัดให้กว้างพอดีหัวพิมพ์
    out.width = widthPx; out.height = c.height;
    const g = out.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height); g.drawImage(c, 0, 0);
    for (const r of logos) dither(out, r);
    return out;
  } finally { root.unmount(); host.remove(); }
}
