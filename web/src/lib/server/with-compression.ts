// ห่อ route handler ให้บีบอัดคำตอบ JSON ขนาดใหญ่ (br/gzip) อัตโนมัติ — ข้อมูลเหมือนเดิมทุกไบต์หลังเบราว์เซอร์คลาย
//   Next 14 ไม่บีบอัดคำตอบของ route handler เอง (ดู compressed-json.ts) → ยอดขาย 90 วัน ~2.9 MB เหลือ ~0.2 MB บนสาย
//   ใช้: export const GET = withCompression(async (req) => { ... })   (คำตอบที่ไม่ใช่ JSON/เล็ก/บีบแล้ว = ส่งตามเดิม)
import zlib from "node:zlib";
import { promisify } from "node:util";

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);
const MIN_BYTES = 4096;

export async function compressResponse(req: Request, res: Response): Promise<Response> {
  try {
    if (!res.body || res.headers.get("content-encoding")) return res;
    if (!/application\/json/i.test(res.headers.get("content-type") ?? "")) return res;
    const ae = req.headers.get("accept-encoding") ?? "";
    const useBr = /\bbr\b/.test(ae), useGz = !useBr && /\bgzip\b/.test(ae);
    if (!useBr && !useGz) return res;
    const raw = Buffer.from(await res.arrayBuffer());
    const headers = new Headers(res.headers);
    let body: Buffer = raw;
    if (raw.length >= MIN_BYTES) {
      try {
        body = useBr
          ? await brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })
          : await gzip(raw, { level: 6 });
        headers.set("Content-Encoding", useBr ? "br" : "gzip");
      } catch { body = raw; headers.delete("Content-Encoding"); }
    }
    const vary = headers.get("vary");
    if (!vary || !/accept-encoding/i.test(vary)) headers.set("Vary", vary ? `${vary}, Accept-Encoding` : "Accept-Encoding");
    headers.set("Content-Length", String(body.length));
    return new Response(new Uint8Array(body), { status: res.status, statusText: res.statusText, headers });
  } catch {
    return res;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withCompression<A extends any[], R extends Request, O extends Response | undefined>(handler: (req: R, ...rest: A) => Promise<O> | O) {
  return async (req: R, ...rest: A): Promise<O> => {
    const res = await handler(req, ...rest);
    return (res ? await compressResponse(req, res) : res) as O;
  };
}
