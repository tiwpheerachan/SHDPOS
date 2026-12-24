// รวมหัวข้อคู่มือทุกหมวด — เพิ่มหัวข้อใหม่: เขียนในไฟล์หมวด (topics/*.ts) แล้วเพิ่มในรายการนี้
import type { GuideTopic } from "./types";
import { BASIC } from "./topics/basic";
import { CHAT } from "./topics/chat";
import { POS } from "./topics/pos";
import { SALES } from "./topics/sales";
import { PRODUCT } from "./topics/product";
import { STOCK } from "./topics/stock";
import { TRANSFER } from "./topics/transfer";
import { PROMO } from "./topics/promo";
import { CUSTOMER } from "./topics/customer";
import { TEAM } from "./topics/team";
import { OPS } from "./topics/ops";
import { POS_MORE } from "./topics/pos-more";
import { SYSTEM } from "./topics/system";
import { LEARNING } from "./topics/learning";
import { AI } from "./topics/ai";
import { TABS } from "./topics/tabs";
import { JOBS } from "./topics/jobs";
import { TAXINV } from "./topics/taxinv";

export const GUIDE_TOPICS: GuideTopic[] = [...BASIC, ...CHAT, ...JOBS, ...POS, ...SALES, ...PRODUCT, ...STOCK, ...TRANSFER, ...PROMO, ...CUSTOMER, ...TEAM, ...OPS, ...POS_MORE, ...SYSTEM, ...LEARNING, ...AI, ...TABS, ...TAXINV];
const BY_ID = new Map(GUIDE_TOPICS.map((t) => [t.id, t]));
export const topicById = (id: string) => BY_ID.get(id);

/** หัวข้อของหน้านี้: ตรงหน้า หรือหน้าย่อย ("/admin" ตรงตัวเท่านั้น) */
export function topicsForPage(pathname: string, list: GuideTopic[] = GUIDE_TOPICS) {
  const p = pathname.split("?")[0].replace(/\/$/, "") || "/";
  return list.filter((t) => t.pages.some((x) => p === x || (x !== "/admin" && x !== "/pos" && p.startsWith(x + "/"))));
}
