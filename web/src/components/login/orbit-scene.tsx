"use client";

// ฉากหน้าเข้าสู่ระบบ: ภาพคนกลางจอ มีวงแหวนการ์ดแก้วโค้งหมุนรอบ (แนวจาก Orbit Hero ของ @floodesign)
// วาดบน canvas ผืนเดียว — ต้นฉบับใช้ชิ้นส่วน 3D ร้อยกว่าชิ้นใน DOM ซึ่งหนักเกินไปสำหรับเครื่องขายหน้าร้าน
//   การ์ดแต่ละใบวาดเป็นภาพเก็บไว้ครั้งเดียว แล้วแต่ละเฟรมแค่ตัดเป็นแถบวางตามผิวโค้ง · เครื่องช้า = ลดความละเอียดเอง
//   ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" = ภาพนิ่ง · ภาพทั้งหมดอยู่ใน public/login (ย่อแล้ว)
import { useEffect, useRef } from "react";

const RAD = Math.PI / 180;
/** เส้นรอบโลโก้ (หน่วยจาก public/logo.png) — โลโก้มุมซ้ายบน */
export const MARK: [number, number][] = [
  [403, 381], [743, 381], [677, 448], [481, 448], [481, 806], [771, 806], [771, 490], [694, 567], [652, 525], [799, 380], [852, 411], [852, 870], [403, 870],
];

export type OrbitLabel = { title: string; sub: string; icon: string; from: string; to: string };
type Card = { a: number; y: number; arc: number; h: number; logo?: string; /** ด้านของภาพโลโก้เทียบความกว้างการ์ด */ fit?: number; photo?: string; text?: number };
// มุม · ความสูง · ความกว้าง ตามผังของต้นฉบับ (เว้นช่องให้เห็นใบหน้า)
const CARDS: Card[] = [
  { a: -18, y: -0.1, arc: 33.5, h: 0.25, text: 0 },
  { a: -5, y: 0.3, arc: 31, h: 0.225, text: 1 },
  { a: 47, y: 0.13, arc: 37, h: 0.225, text: 3 },
  { a: -52, y: 0.2, arc: 29.6, h: 0.265, photo: "store" },
  { a: 38, y: 0.43, arc: 29, h: 0.225, photo: "robot" },
  { a: 84, y: -0.09, arc: 27, h: 0.25, logo: "dreame", fit: 0.98 },
  { a: -104, y: -0.09, arc: 34, h: 0.25, text: 2 },
  { a: -92, y: 0.28, arc: 25, h: 0.225, photo: "headphones" },
  { a: 104, y: 0.33, arc: 32, h: 0.22, text: 4 },
  { a: -134, y: 0.2, arc: 27, h: 0.24, logo: "anker", fit: 0.95 },
  { a: 146, y: -0.09, arc: 35, h: 0.25, text: 5 },
  { a: 178, y: 0.22, arc: 26, h: 0.25, logo: "mihome", fit: 0.7 },
  { a: -158, y: -0.07, arc: 27, h: 0.25, logo: "ddpai", fit: 1 },
  { a: 142, y: 0.36, arc: 26, h: 0.23, logo: "soundcore", fit: 0.72 },
];
// เอียงให้มองจากด้านล่างขึ้นไป: การ์ดด้านหน้าอยู่ระดับใบหน้า ด้านหลังอยู่ต่ำลง
const PITCH = -15.7 * RAD, ROLL = -2.8 * RAD, PERSP = 5.84, STEP = 2;
const PAD = 2;

const file = (c: Card) => (c.logo ? `ink-${c.logo}` : c.photo ?? "");
const src = (name: string) => `/login/${name}.webp`;

type Face = { front: HTMLCanvasElement; back: HTMLCanvasElement; w: number; h: number };

function bitmap(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w + PAD * 2; c.height = h + PAD * 2;
  const g = c.getContext("2d")!;
  g.translate(PAD, PAD);
  g.beginPath(); g.roundRect(0, 0, w, h, h * 0.165); g.clip();
  paint(g);
  return c;
}

function makeFace(card: Card, R: number, img: HTMLImageElement | null, labels: OrbitLabel[]): Face {
  const h = Math.max(8, Math.round(R * card.h * 1.2)), w = Math.max(8, Math.round(R * card.arc * RAD * 1.2));
  const edge = (g: CanvasRenderingContext2D, top: string, bottom: string) => {
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, top); l.addColorStop(1, bottom);
    g.strokeStyle = l; g.lineWidth = Math.max(2, h * 0.025);
    g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, h * 0.17); g.stroke();
  };
  const front = bitmap(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, w, h * 0.4);
    bg.addColorStop(0, "#efefed"); bg.addColorStop(0.42, "#fbfbfa"); bg.addColorStop(1, "#e6e6e3");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (img && card.photo) {
      const k = Math.max(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k;
      g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
    } else if (img) {
      const side = w * (card.fit ?? 0.9);
      g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side);
    } else if (card.text !== undefined) {
      const l = labels[card.text], font = "Inter, system-ui, sans-serif";
      const chip = h * 0.36, cx = h * 0.24, cy = (h - chip) / 2, x = cx + chip + h * 0.17, room = w - x - h * 0.12;
      const cg = g.createLinearGradient(cx, cy, cx + chip, cy + chip); cg.addColorStop(0, l.from); cg.addColorStop(1, l.to);
      g.fillStyle = cg; g.beginPath(); g.roundRect(cx, cy, chip, chip, chip * 0.32); g.fill();
      g.save(); g.translate(cx + chip * 0.22, cy + chip * 0.22); g.scale((chip * 0.56) / 24, (chip * 0.56) / 24);
      g.strokeStyle = "#0b0e16"; g.lineWidth = 2.3; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(l.icon)); g.restore();
      g.textBaseline = "alphabetic";
      g.fillStyle = "#191919"; g.font = `500 ${h * 0.235}px ${font}`; g.fillText(l.title, x, h * 0.49, room);
      g.fillStyle = "#74736f"; g.font = `400 ${h * 0.128}px ${font}`; g.fillText(l.sub, x, h * 0.69, room);
    }
    edge(g, "rgba(255,255,255,1)", "rgba(255,255,255,.75)");
  });
  // ด้านใน (เห็นตอนการ์ดอยู่ด้านหลัง) เป็นเทาอ่อนเรียบ
  const back = bitmap(w, h, (g) => { g.fillStyle = "#e9e9e6"; g.fillRect(0, 0, w, h); });
  return { front, back, w, h };
}

/** labels ต้องเป็นค่าคงที่นอกคอมโพเนนต์ · focus = ลำดับใน labels ที่ให้หมุนมาด้านหน้า (null = หมุนเอง) */
export function OrbitScene({ labels, focus, className }: { labels: OrbitLabel[]; focus: number | null; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef(focus);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => { want.current = focus; redraw.current?.(); }, [focus]);

  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d");
    if (!g) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dpr = Math.min(window.devicePixelRatio || 1, window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
    let W = 0, Hh = 0, R = 0, cx = 0, cy = 0, raf = 0, alive = true, yaw = 0, aim = 0;
    let faces: Face[] = [];
    const imgs = new Map<string, HTMLImageElement>();

    let man: HTMLCanvasElement | null = null, manAt = 0;
    // จอแนวนอน: ใบหน้าเต็มฉาก คอล้นขอบล่าง · จอแนวตั้ง: ยืดตามความกว้าง แล้ววางชิดขอบล่าง
    const manH = () => Math.min(Hh * 1.14, Math.max(R * 1.72, W * 1.15));
    const manTop = () => Math.max(Hh * 0.02, Hh - manH() + 4 * dpr);
    // ย่อภาพคนให้พอดีจอไว้ครั้งเดียว (ช่วงคอล้นขอบล่างของจอ เพื่อให้ใบหน้าใหญ่)
    const buildMan = () => {
      const im = imgs.get("host"); if (!im || !Hh) return;
      const h = Math.round(manH()), w = Math.round((h * im.width) / im.height);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const m = c.getContext("2d")!; m.imageSmoothingQuality = "high"; m.drawImage(im, 0, 0, w, h);
      man = c;
    };

    const build = () => { faces = CARDS.map((c) => makeFace(c, R, imgs.get(file(c)) ?? null, labels)); buildMan(); };
    const size = () => {
      const b = cv.getBoundingClientRect();
      if (!b.width || !b.height) return;
      W = Math.round(b.width * dpr); Hh = Math.round(b.height * dpr);
      cv.width = W; cv.height = Hh;
      // กว้างพอดีจอใหญ่ · จอมือถือให้วงแหวนล้นขอบนิดหน่อยเพื่อให้โลโก้แบรนด์ยังอ่านออก
      R = Math.min(Math.max(W * 0.235, Math.min(W * 0.46, 190 * dpr)), Hh * 0.68);
      cx = W / 2; cy = manTop() + manH() * 0.44;
      build();
    };

    const cp = Math.cos(PITCH), sp = Math.sin(PITCH), cr = Math.cos(ROLL), sr = Math.sin(ROLL);
    const P = { x: 0, y: 0 };
    const project = (ang: number, y: number) => {
      const X = Math.sin(ang), Z = Math.cos(ang);
      const y1 = y * cp + Z * sp, z1 = Z * cp - y * sp, s = (PERSP / (PERSP - z1)) * R;
      P.x = cx + (X * cr - y1 * sr) * s; P.y = cy + (X * sr + y1 * cr) * s;
    };

    // เงาไล่ตามความโค้ง: ระบายทับทั้งใบครั้งเดียว (ทำทีละแถบจะเห็นเป็นเส้น)
    const shadeCard = (c: Card, spin: number) => {
      let mid = (c.a + spin) % 360; if (mid > 180) mid -= 360; if (mid < -180) mid += 360;
      const l = mid - c.arc / 2, r = mid + c.arc / 2, from = Math.max(l, -90), to = Math.min(r, 90);
      if (to - from < 0.5) return;
      const rad = c.h * 0.165, M = 24, top: number[] = [], bot: number[] = [];
      for (let k = 0; k <= M; k++) {
        const u = k / M, a = from + (to - from) * (0.5 - Math.cos(u * Math.PI) / 2); // จุดถี่ที่ขอบ เพื่อให้มุมมนตรงกับการ์ด
        const edge = Math.min(a - l, r - a) * RAD, cut = edge < rad ? rad - Math.sqrt(Math.max(0, rad * rad - (rad - edge) ** 2)) : 0;
        project(a * RAD, c.y - c.h / 2 + cut); top.push(P.x, P.y);
        project(a * RAD, c.y + c.h / 2 - cut); bot.push(P.x, P.y);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const x0 = top[0], x1 = top[M * 2], span = x1 - x0;
      if (span < 1) return;
      const fill = g.createLinearGradient(x0, 0, x1, 0);
      for (let k = 0; k <= 6; k++) {
        const a = from + ((to - from) * k) / 6;
        project(a * RAD, 0);
        fill.addColorStop(Math.min(1, Math.max(0, (P.x - x0) / span)), `rgba(70,68,60,${(0.42 * (1 - Math.cos(a * RAD))).toFixed(3)})`);
      }
      g.beginPath();
      for (let k = 0; k <= M; k++) g.lineTo(top[k * 2], top[k * 2 + 1]);
      for (let k = M; k >= 0; k--) g.lineTo(bot[k * 2], bot[k * 2 + 1]);
      g.fillStyle = fill; g.fill();
    };

    const ring = (spin: number, front: boolean) => {
      // เส้นวงโคจรบาง ๆ
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.beginPath();
      for (let i = 0; i <= 48; i++) { project((front ? -90 + i * 3.75 : 90 + i * 3.75) * RAD, 0); if (i) g.lineTo(P.x, P.y); else g.moveTo(P.x, P.y); }
      g.strokeStyle = front ? "rgba(30,30,30,.13)" : "rgba(30,30,30,.08)"; g.lineWidth = dpr; g.stroke();

      const order = CARDS.map((c, i) => ({ i, z: Math.cos((c.a + spin) * RAD) })).sort((a, b) => a.z - b.z);
      for (const { i } of order) {
        const c = CARDS[i], f = faces[i], n = Math.ceil(c.arc / STEP), d = c.arc / n, sw = f.w / n, top = c.y - c.h / 2, bot = c.y + c.h / 2;
        for (let k = 0; k < n; k++) {
          const a0 = (c.a + spin - c.arc / 2 + d * k) * RAD, a1 = a0 + d * RAD, cos = Math.cos((a0 + a1) / 2);
          if (cos > 0 !== front) continue;
          project(a0, top); const x0 = P.x, y0 = P.y;
          project(a1, top); const x1 = P.x, y1 = P.y;
          project(a0, bot); const x2 = P.x, y2 = P.y;
          g.setTransform((x1 - x0) / sw, (y1 - y0) / sw, (x2 - x0) / f.h, (y2 - y0) / f.h, x0, y0);
          // เหลื่อมไปทางแถบถัดไปเล็กน้อย กันเห็นรอยต่อ
          const sx = k ? PAD + sw * k : 0, dx = k ? 0 : -PAD, last = k === n - 1;
          const ww = Math.min(sw + (k ? 0 : PAD) + (last ? PAD : 1.5), f.w + PAD * 2 - sx);
          g.drawImage(front ? f.front : f.back, sx, 0, ww, f.h + PAD * 2, dx, -PAD, ww, f.h + PAD * 2);
        }
        if (front) shadeCard(c, spin);
      }
    };

    const paint = (spin: number, side: number, lift: number, now: number) => {
      if (!R) return;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, Hh);
      ring(spin, false);
      if (man) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        const k = still ? 1 : Math.min(1, (now - manAt) / 700);
        g.globalAlpha = k; g.drawImage(man, cx - man.width / 2 + side, manTop() + lift + (1 - k) * 24 * dpr); g.globalAlpha = 1;
      }
      ring(spin, true);
    };
    const REST = 10; // มุมที่จัดไว้สวยที่สุด (ใช้กับภาพนิ่ง)
    const rest = () => paint(want.current === null ? REST : -cardAngle(want.current), 0, 0, 0);
    const cardAngle = (label: number) => CARDS.find((c) => c.text === label)?.a ?? 0;

    const t0 = performance.now();
    let last = t0, slow = 0, seen = 0, spin = REST - 80, speed = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000, gap = now - last; last = now;
      // วัด 60 เฟรมหลังเปิดหน้า: ส่วนใหญ่ช้ากว่า ~40 fps → ลดความละเอียดครั้งเดียว
      if (t > 2 && seen < 60 && gap < 400) { seen++; if (gap > 25) slow++; if (seen === 60 && slow > 30 && dpr > 1) { dpr = 1; size(); } }
      const dt = Math.min(gap, 60) / 1000;
      if (want.current !== null) { // เลือกเมนู → หมุนทางที่ใกล้ที่สุดมาหน้า
        let off = (-cardAngle(want.current) - spin) % 360; if (off > 180) off -= 360; if (off < -180) off += 360;
        speed = 0; spin += off * (1 - Math.exp(-dt * 5));
      } else {
        const to = 7 + 90 * Math.exp(-t * 2.2); // เปิดหน้า: หมุนเข้ามาเร็วแล้วผ่อนลง
        speed += (to - speed) * Math.min(1, dt * (t < 2 ? 12 : 2)); spin += speed * dt;
      }
      yaw += (aim - yaw) * 0.05;
      paint(spin, yaw * -26 * dpr, Math.sin(t * 0.8) * 2.5 * dpr, now);
      raf = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => { aim = (ev.clientX / window.innerWidth - 0.5) * 0.7; };

    size();
    const ro = new ResizeObserver(() => { size(); if (still) rest(); });
    ro.observe(cv);
    if (still) rest();
    else { raf = requestAnimationFrame(tick); window.addEventListener("pointermove", move, { passive: true }); }

    // โลโก้/ฟอนต์มาถึงแล้วค่อยวาดการ์ดใหม่ (ไม่ขวางการเข้าสู่ระบบ)
    redraw.current = () => { if (still) rest(); };
    const redo = () => { if (alive && R) { build(); if (still) rest(); } };
    void Promise.all(["host", ...CARDS.map(file).filter(Boolean)].map((name) => new Promise<void>((ok) => {
      const im = new Image();
      im.onload = () => { imgs.set(name, im); if (name === "host") { manAt = performance.now(); buildMan(); if (still) rest(); } ok(); };
      im.onerror = () => ok();
      im.src = src(name);
    }))).then(redo);
    void document.fonts?.ready.then(redo);

    return () => { alive = false; redraw.current = null; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("pointermove", move); };
  }, [labels]);

  return <canvas ref={ref} aria-hidden className={className} />;
}
