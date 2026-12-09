// JSON response ที่บีบอัดเอง (br/gzip) — Next 14 ไม่บีบอัดคำตอบของ route handler (วัดแล้วทั้ง dev/start)
//   แคตตาล็อก ~5 MB → ~0.25 MB เมื่อส่งแบบ br · เบราว์เซอร์คลายให้เองอัตโนมัติ (fetch ไม่ต้องแก้)
import zlib from "node:zlib";
import { promisify } from "node:util";

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

export async function compressedJson(
  req: Request,
  data: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Promise<Response> {
  const raw = Buffer.from(JSON.stringify(data));
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Accept-Encoding",
    ...init.headers,
  });
  const ae = req.headers.get("accept-encoding") ?? "";
  let body: Buffer = raw;
  try {
    if (raw.length > 2048 && /\bbr\b/.test(ae)) {
      body = await brotli(raw, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
          [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
        },
      });
      headers.set("Content-Encoding", "br");
    } else if (raw.length > 2048 && /\bgzip\b/.test(ae)) {
      body = await gzip(raw, { level: 6 });
      headers.set("Content-Encoding", "gzip");
    }
  } catch {
    body = raw;
    headers.delete("Content-Encoding");
  }
  headers.set("Content-Length", String(body.length));
  return new Response(new Uint8Array(body), { status: init.status ?? 200, headers });
}
