"use client";
// รูปสินค้า: รูปที่อัปโหลดในระบบ (image_url) ก่อน · ไม่มี → รูปจาก Dataverse ตามรหัส SKU (/api/img/sku — ลิงก์ชั่วคราว ไม่เก็บไว้)
//   โหลดไม่ได้/ไม่มีรูป → ไอคอนกล่อง · lazy load
import { useEffect, useState } from "react";
import { Package } from "lucide-react";

export const skuImageUrl = (sku: string | null | undefined, i = 0) => (sku ? `/api/img/sku?c=${encodeURIComponent(sku)}${i ? `&i=${i}` : ""}` : null);

export function SkuImage({ sku, src, alt = "", className = "", iconSize = 22, fit = "cover" }: {
  sku?: string | null; src?: string | null; alt?: string; className?: string; iconSize?: number; fit?: "cover" | "contain";
}) {
  const first = src || skuImageUrl(sku);
  const [url, setUrl] = useState(first);
  const [failed, setFailed] = useState(!first);
  useEffect(() => { const f = src || skuImageUrl(sku); setUrl(f); setFailed(!f); }, [src, sku]);
  if (failed || !url) return <div className={`grid place-items-center bg-surface2/60 text-muted/40 ${className}`}><Package size={iconSize} /></div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" decoding="async" className={`${fit === "cover" ? "object-cover" : "object-contain"} bg-white ${className}`}
      onError={() => { const fb = skuImageUrl(sku); if (src && fb && url !== fb) setUrl(fb); else setFailed(true); }} />
  );
}
