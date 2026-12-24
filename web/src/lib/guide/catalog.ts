// สารบัญคู่มือสำหรับหน้าเว็บ — มีชื่อ/หน้า/สิทธิ์ของทุกบท แต่เนื้อหาแต่ละขั้นโหลดเมื่อเปิดบทนั้น
//   ฝั่งเซิร์ฟเวอร์ที่ต้องใช้เนื้อหาเต็มใช้ registry.ts
import { GUIDE_INDEX, TOPIC_FILES } from "./index.generated";
import type { GuideTopic, GuideTopicInfo } from "./types";

export const GUIDE_TOPICS = GUIDE_INDEX;
const BY_ID = new Map(GUIDE_INDEX.map((t) => [t.id, t]));
export const topicById = (id: string) => BY_ID.get(id);

/** หัวข้อของหน้านี้: ตรงหน้า หรือหน้าย่อย ("/admin" ตรงตัวเท่านั้น) */
export function topicsForPage(pathname: string, list: GuideTopicInfo[] = GUIDE_TOPICS) {
  const p = pathname.split("?")[0].replace(/\/$/, "") || "/";
  return list.filter((t) => t.pages.some((x) => p === x || (x !== "/admin" && x !== "/pos" && p.startsWith(x + "/"))));
}
/** เนื้อหาเต็มของบท (โหลดเฉพาะไฟล์หมวดของบทนั้น) */
export async function loadTopic(id: string): Promise<GuideTopic | null> {
  const t = BY_ID.get(id); if (!t) return null;
  return Object.values(await TOPIC_FILES[t.file]()).flat().find((x) => x.id === id) ?? null;
}
/** ชื่อทุกขั้นของทุกบท — ใช้ตอนพิมพ์ค้นหาในศูนย์คู่มือเท่านั้น */
export async function loadStepTitles(): Promise<Map<string, string>> {
  const all = (await Promise.all(Object.values(TOPIC_FILES).map((f) => f()))).flatMap((m) => Object.values(m).flat());
  return new Map(all.map((t) => [t.id, t.steps.flatMap((s) => [...s.title]).join(" ").toLowerCase()]));
}
