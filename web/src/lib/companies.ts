// =====================================================================
// บริษัทในกลุ่ม (นิติบุคคลผู้ออกใบเสร็จ/ใบกำกับภาษี) — จากหัวจดหมายทางการของแต่ละบริษัท
//   ใช้ในหน้าแม่แบบใบเสร็จ: เลือกบริษัทแล้วเติมชื่อไทย/อังกฤษ · ที่อยู่ · เลขผู้เสียภาษี · โทร · โลโก้ ให้อัตโนมัติ
//   โลโก้ /company-logos/<key>.png (ตัดจากหัวจดหมาย) · หัวจดหมายเต็ม /company-letterheads/<key>.png
// =====================================================================
export type Company = { key: string; name_th: string; name_en: string; address: string; tax_id: string; phone: string; logo: string; short: string };

export const COMPANIES: Company[] = [
  { key: "shd", short: "SHD Technology", name_th: "บริษัท เอสเอชดี เทคโนโลยี จำกัด", name_en: "SHD TECHNOLOGY CO., LTD.",
    address: "168 อาคารไอซีเอส ชั้นที่ 7 ห้อง 703-704 ถนนเจริญนคร แขวงคลองต้นไทร เขตคลองสาน กรุงเทพมหานคร 10600", tax_id: "0105563022918", phone: "02-700-4088", logo: "/company-logos/shd.png" },
  { key: "hashtag", short: "Hashtag Selection", name_th: "บริษัท แฮชแท็ก ซีเล็คชั่น จำกัด", name_en: "HASHTAG SELECTION CO., LTD.",
    address: "168 อาคารไอซีเอส ทาวเวอร์ ชั้นที่ 7 ห้อง 701 ถนนเจริญนคร แขวงคลองต้นไทร เขตคลองสาน กรุงเทพมหานคร 10600", tax_id: "0105568015456", phone: "02-700-4088", logo: "/company-logos/hashtag.png" },
  { key: "teranova", short: "Teranova Technology", name_th: "บริษัท เทราโนวา เทคโนโลยี จำกัด", name_en: "TERANOVA TECHNOLOGY CO., LTD.",
    address: "168 อาคารไอซีเอส ชั้นที่ 7 ห้อง 702 ถนนเจริญนคร แขวงคลองต้นไทร เขตคลองสาน กรุงเทพมหานคร 10600", tax_id: "0105569112277", phone: "02-700-4088", logo: "/company-logos/teranova.png" },
  { key: "ptc", short: "PTC Distribution", name_th: "บริษัท พี ที ซี ดิสทริบิวชั่น จำกัด", name_en: "PTC DISTRIBUTION CO., LTD.",
    address: "199/9 ถนนรัชดาภิเษก (ท่าพระ-ตากสิน) แขวงบุคคโล เขตธนบุรี กรุงเทพมหานคร 10600", tax_id: "0105568104092", phone: "02-700-4088", logo: "/company-logos/ptc.png" },
  { key: "topone", short: "Top One Distribution", name_th: "บริษัท ท็อป วัน ดิสทริบิวชั่น จำกัด", name_en: "TOP ONE DISTRIBUTION CO., LTD.",
    address: "41 ซ.เอกชัย 108 แขวงบางบอนเหนือ เขตบางบอน กรุงเทพมหานคร 10150", tax_id: "0105565027615", phone: "02-700-4088", logo: "/company-logos/topone.png" },
  { key: "rabbit", short: "Rabbit (Thailand)", name_th: "บริษัท แรบบิท (ประเทศไทย) จำกัด", name_en: "RABBIT (THAILAND) CO., LTD.",
    address: "88/131 ถนนกัลปพฤกษ์ แขวงบางแค เขตบางแค กรุงเทพมหานคร 10160", tax_id: "0105561071873", phone: "02-700-4088", logo: "/company-logos/rabbit.png" },
];
export const companyByKey = (k?: string | null) => COMPANIES.find((c) => c.key === k) ?? null;
