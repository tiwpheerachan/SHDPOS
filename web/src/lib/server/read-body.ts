// อ่านตัวคำขอ JSON — รับแบบบีบอัด (Content-Encoding: gzip/deflate) ได้ เช่น "เปิดใน Excel ของแอป" ส่งตาราง 1.5 MB เหลือ ~0.1 MB
//   จำกัดขนาดหลังคลาย (กันไฟล์ระเบิด) · อ่าน/คลายไม่ได้ = {} (เหมือน req.json().catch(() => ({})) เดิม)
import zlib from "node:zlib";
import { promisify } from "node:util";

const gunzip = promisify(zlib.gunzip), inflate = promisify(zlib.inflate);
const MAX_BYTES = 40 * 1024 * 1024;

export async function readJsonBody(req: Request, maxBytes = MAX_BYTES): Promise<Record<string, unknown>> {
  try {
    const enc = (req.headers.get("content-encoding") ?? "").trim().toLowerCase();
    let buf = Buffer.from(await req.arrayBuffer());
    if (enc === "gzip") buf = await gunzip(buf, { maxOutputLength: maxBytes });
    else if (enc === "deflate") buf = await inflate(buf, { maxOutputLength: maxBytes });
    else if (enc && enc !== "identity") return {};
    if (buf.length > maxBytes) return {};
    const j = JSON.parse(buf.toString("utf8")) as unknown;
    return j && typeof j === "object" && !Array.isArray(j) ? (j as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
