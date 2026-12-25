// ชนิดรูปจากเนื้อไฟล์จริง (ไม่เชื่อชื่อไฟล์หรือชนิดที่เบราว์เซอร์บอก) — ใช้กับไฟล์จากคนที่ไม่ได้ล็อกอิน
export function sniffImage(b: Uint8Array): { ext: string; mime: string } | null {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && at(1, "PNG\r\n")) return { ext: "png", mime: "image/png" };
  if (at(0, "RIFF") && at(8, "WEBP")) return { ext: "webp", mime: "image/webp" };
  if (at(4, "ftyp") && ["heic", "heix", "hevc", "mif1", "msf1", "heim", "heis"].some((x) => at(8, x))) return { ext: "heic", mime: "image/heic" };
  return null;
}
