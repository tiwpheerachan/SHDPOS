"use client";

// ฉากหน้าเข้าสู่ระบบ: โลโก้ SHD POS หนา 3 มิติ มีวงแหวนการ์ดแบรนด์โค้งหมุนรอบ (ได้แนวจาก Orbit Hero ของ @floodesign)
// วาดบน canvas ผืนเดียว — ต้นฉบับใช้ชิ้นส่วน 3D ร้อยกว่าชิ้นใน DOM ซึ่งหนักเกินไปสำหรับเครื่องขายหน้าร้าน
//   การ์ดแต่ละใบวาดเป็นภาพเก็บไว้ครั้งเดียว แล้วแต่ละเฟรมแค่ตัดเป็นแถบวางตามผิวโค้ง · เครื่องช้า = ลดความละเอียดเอง
//   ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" = ภาพนิ่ง
import { useEffect, useRef } from "react";

const RAD = Math.PI / 180;
/** เส้นรอบโลโก้ (หน่วยจาก public/logo.png) — ใช้ทั้งฉากนี้และโลโก้มุมซ้ายบน */
export const MARK: [number, number][] = [
  [403, 381], [743, 381], [677, 448], [481, 448], [481, 806], [771, 806], [771, 490], [694, 567], [652, 525], [799, 380], [852, 411], [852, 870], [403, 870],
];
const MX = 627.5, MY = 625, MH = 490;

type Card = { a: number; y: number; arc: number; logo?: string; /** ด้านของภาพโลโก้เทียบความกว้างการ์ด */ fit?: number; text?: number };
const H = 0.25; // ความสูงการ์ดเทียบรัศมีวงแหวน
const CARDS: Card[] = [
  { a: 0, y: -0.15, arc: 40, logo: "dreame.png", fit: 0.92 },
  { a: 57, y: -0.17, arc: 36, text: 0 },
  { a: 118, y: -0.14, arc: 42, logo: "anker.jpg", fit: 0.95 },
  { a: 178, y: -0.17, arc: 34, logo: "mihome.webp", fit: 0.62 },
  { a: 238, y: -0.14, arc: 40, text: 1 },
  { a: 299, y: -0.16, arc: 38, logo: "ddpai.jpg", fit: 1 },
  { a: 28, y: 0.15, arc: 38, logo: "soundcore.jpeg", fit: 0.58 },
  { a: 88, y: 0.17, arc: 42, logo: "mova.png", fit: 0.9 },
  { a: 149, y: 0.14, arc: 38, text: 2 },
  { a: 208, y: 0.17, arc: 36, logo: "levoit.jpeg", fit: 0.9 },
  { a: 269, y: 0.15, arc: 42, logo: "70mai.png", fit: 0.84 },
  { a: 330, y: 0.17, arc: 38, text: 3 },
];
const PITCH = 15 * RAD, ROLL = -3 * RAD, PERSP = 5.6, STEP = 2;
const PAD = 2;

type Face = { front: HTMLCanvasElement; back: HTMLCanvasElement; w: number; h: number };

function bitmap(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w + PAD * 2; c.height = h + PAD * 2;
  const g = c.getContext("2d")!;
  g.translate(PAD, PAD);
  g.beginPath(); g.roundRect(0, 0, w, h, h * 0.17); g.clip();
  paint(g);
  return c;
}

function makeFace(card: Card, R: number, img: HTMLImageElement | null, labels: [string, string][]): Face {
  const h = Math.max(8, Math.round(R * H * 1.2)), w = Math.max(8, Math.round(R * card.arc * RAD * 1.2));
  // สีพื้นการ์ด = สีมุมภาพโลโก้ของแบรนด์เอง
  let rgb: [number, number, number] | null = null;
  if (img) {
    const s = document.createElement("canvas"); s.width = s.height = 1;
    const g = s.getContext("2d")!; g.drawImage(img, 4, 4, 1, 1, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; rgb = [d[0], d[1], d[2]];
  }
  const black = !rgb || rgb[0] + rgb[1] + rgb[2] < 60;
  const edge = (g: CanvasRenderingContext2D, color: string) => {
    g.strokeStyle = color; g.lineWidth = Math.max(1.5, h * 0.018);
    g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, h * 0.17); g.stroke();
  };
  const front = bitmap(w, h, (g) => {
    if (black) {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#1b202c"); bg.addColorStop(1, "#0e1119");
      g.fillStyle = bg;
    } else g.fillStyle = `rgb(${rgb!.join(",")})`;
    g.fillRect(0, 0, w, h);
    if (img) {
      const side = w * (card.fit ?? 0.9);
      if (black) g.globalCompositeOperation = "lighten";
      g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side);
      g.globalCompositeOperation = "source-over";
    } else if (card.text !== undefined) {
      const [title, sub] = labels[card.text];
      const font = '"Noto Sans Thai", Inter, system-ui, sans-serif', x = h * 0.3, room = w - x * 2;
      g.textBaseline = "alphabetic";
      g.fillStyle = "#f4f6fb"; g.font = `600 ${h * 0.25}px ${font}`; g.fillText(title, x, h * 0.47, room);
      g.fillStyle = "#98a2b8"; g.font = `400 ${h * 0.145}px ${font}`; g.fillText(sub, x, h * 0.72, room);
    }
    edge(g, black ? "rgba(255,255,255,.17)" : "rgba(255,255,255,.28)");
  });
  // ด้านใน (เห็นตอนการ์ดอยู่หลังโลโก้) รับแสงน้ำเงินจากโลโก้ ปนสีแบรนด์นิดหน่อย
  const back = bitmap(w, h, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b1738"); bg.addColorStop(1, "#091029");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (!black) { g.globalAlpha = 0.22; g.fillStyle = `rgb(${rgb!.join(",")})`; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    edge(g, "rgba(96,165,255,.26)");
  });
  return { front, back, w, h };
}

export function OrbitScene({ labels, className }: { labels: [string, string][]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(labels);

  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d");
    if (!g) return;
    const texts = JSON.parse(key) as [string, string][];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dpr = Math.min(window.devicePixelRatio || 1, window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
    let W = 0, Hh = 0, R = 0, cx = 0, cy = 0, raf = 0, alive = true, yaw = 0, aim = 0;
    let faces: Face[] = [];
    const imgs = new Map<string, HTMLImageElement>();

    const path = new Path2D();
    MARK.forEach(([x, y], i) => (i ? path.lineTo(x - MX, y - MY) : path.moveTo(x - MX, y - MY)));
    path.closePath();
    const grad = (stops: [number, string][]) => {
      const l = g.createLinearGradient(-224, 245, 224, -245);
      stops.forEach(([p, c]) => l.addColorStop(p, c));
      return l;
    };
    const faceFill = grad([[0, "#2a0fc4"], [0.36, "#0a4dff"], [0.68, "#0a9dff"], [1, "#19f0ff"]]);
    const sideFill = grad([[0, "#0d0647"], [0.5, "#062a8f"], [1, "#0677a8"]]);

    const build = () => { faces = CARDS.map((c) => makeFace(c, R, c.logo ? imgs.get(c.logo) ?? null : null, texts)); };
    const size = () => {
      const b = cv.getBoundingClientRect();
      if (!b.width || !b.height) return;
      W = Math.round(b.width * dpr); Hh = Math.round(b.height * dpr);
      cv.width = W; cv.height = Hh;
      // กว้างพอดีจอใหญ่ · จอมือถือให้วงแหวนล้นขอบนิดหน่อยเพื่อให้โลโก้แบรนด์ยังอ่านออก
      R = Math.min(Math.max(W * 0.255, Math.min(W * 0.46, 190 * dpr)), Hh * 0.68);
      cx = W / 2; cy = Hh * 0.52;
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
      const rad = H * 0.17, M = 24, top: number[] = [], bot: number[] = [];
      for (let k = 0; k <= M; k++) {
        const u = k / M, a = from + (to - from) * (0.5 - Math.cos(u * Math.PI) / 2); // จุดถี่ที่ขอบ เพื่อให้มุมมนตรงกับการ์ด
        const edge = Math.min(a - l, r - a) * RAD, cut = edge < rad ? rad - Math.sqrt(Math.max(0, rad * rad - (rad - edge) ** 2)) : 0;
        project(a * RAD, c.y - H / 2 + cut); top.push(P.x, P.y);
        project(a * RAD, c.y + H / 2 - cut); bot.push(P.x, P.y);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const x0 = top[0], x1 = top[M * 2], span = x1 - x0;
      if (span < 1) return;
      const fill = g.createLinearGradient(x0, 0, x1, 0);
      for (let k = 0; k <= 6; k++) {
        const a = from + ((to - from) * k) / 6;
        project(a * RAD, 0);
        fill.addColorStop(Math.min(1, Math.max(0, (P.x - x0) / span)), `rgba(6,7,12,${(0.62 * (1 - Math.cos(a * RAD))).toFixed(3)})`);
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
      g.strokeStyle = front ? "rgba(255,255,255,.13)" : "rgba(110,170,255,.16)"; g.lineWidth = dpr; g.stroke();

      const order = CARDS.map((c, i) => ({ i, z: Math.cos((c.a + spin) * RAD) })).sort((a, b) => a.z - b.z);
      for (const { i } of order) {
        const c = CARDS[i], f = faces[i], n = Math.ceil(c.arc / STEP), d = c.arc / n, sw = f.w / n, top = c.y - H / 2, bot = c.y + H / 2;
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

    const mark = (turn: number, lift: number) => {
      const S = (R * 0.94) / MH, depth = 78, N = 20, c = Math.cos(turn), s = Math.sin(turn), my = cy - R * 0.2 + lift;
      for (let i = 0; i <= N; i++) {
        const z = -depth + (2 * depth * i) / N, q = S * (1 + (z * c) / 3400);
        g.setTransform(c * q, 0, 0, q, cx + z * s * S, my + z * 0.2 * S);
        g.fillStyle = i === N ? faceFill : sideFill;
        g.fill(path);
      }
      g.strokeStyle = "rgba(205,240,255,.55)"; g.lineWidth = 2.2; g.stroke(path);
    };

    const paint = (spin: number, turn: number, lift: number) => {
      if (!R) return;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, Hh);
      ring(spin, false); mark(turn, lift); ring(spin, true);
    };
    const REST = -14; // มุมที่จัดไว้สวยที่สุด (ใช้กับภาพนิ่ง)
    const rest = () => paint(REST, -0.32, 0);

    const t0 = performance.now();
    let last = t0, slow = 0, seen = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 1000, gap = now - last; last = now;
      // วัด 60 เฟรมหลังเปิดหน้า: ส่วนใหญ่ช้ากว่า ~40 fps → ลดความละเอียดครั้งเดียว
      if (t > 2 && seen < 60 && gap < 400) { seen++; if (gap > 25) slow++; if (seen === 60 && slow > 30 && dpr > 1) { dpr = 1; size(); } }
      const e = 1 - Math.pow(1 - Math.min(t / 1.8, 1), 4);
      yaw += (aim - yaw) * 0.05;
      paint(REST - 80 * (1 - e) + t * 7, -0.12 + Math.sin(t * 0.5) * 0.24 + yaw, Math.sin(t * 0.9) * R * 0.012);
      raf = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => { aim = (ev.clientX / window.innerWidth - 0.5) * 0.7; };

    size();
    const ro = new ResizeObserver(() => { size(); if (still) rest(); });
    ro.observe(cv);
    if (still) rest();
    else { raf = requestAnimationFrame(tick); window.addEventListener("pointermove", move, { passive: true }); }

    // โลโก้/ฟอนต์มาถึงแล้วค่อยวาดการ์ดใหม่ (ไม่ขวางการเข้าสู่ระบบ)
    const redo = () => { if (alive && R) { build(); if (still) rest(); } };
    void Promise.all(CARDS.filter((c) => c.logo).map((c) => new Promise<void>((ok) => {
      const im = new Image();
      im.onload = () => { imgs.set(c.logo!, im); ok(); };
      im.onerror = () => ok();
      im.src = `/logos/${c.logo}`;
    }))).then(redo);
    void document.fonts?.ready.then(redo);

    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("pointermove", move); };
  }, [key]);

  return <canvas ref={ref} aria-hidden className={className} />;
}
