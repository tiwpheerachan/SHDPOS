"use client";
// แบบฟอร์มสาขา (0181) — ป้ายสถานะ 3 ภาษา · เรียก API · ปุ่มส่งเข้าแชท/คัดลอกลิงก์ · แม่แบบตั้งต้น
import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { openChat } from "@/lib/chat-store";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import type { Answer, FieldType, FormField, FormLayout, FormRun, Metric, RunPhase, TextFormat, Visibility } from "@/lib/forms";
import type { AssignResult, SkipWhy } from "@/lib/jobs";
import { dailyFields, reportMetricText } from "./daily-text";
import { asks, type FormStyle } from "@/lib/forms";
import { bdate, dow, hm } from "@/components/work/count-shared";
import { WD_EN, WD_TH, WD_ZH } from "@/lib/count-schedule";

export type Lx = (th: string, en: string, zh: string) => string;
export async function api<T = Record<string, unknown>>(url: string, body?: object | FormData, method?: string): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { cache: "no-store", method: method ?? (body ? "POST" : "GET"), signal: AbortSignal.timeout(body instanceof FormData ? 90_000 : 25_000), ...(body instanceof FormData ? { body } : body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(new Error("เชื่อมต่อไม่ได้ ลองอีกครั้ง"), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j as { error?: string }).error ?? `HTTP ${r.status}`), { status: r.status });
  return j as T;
}
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const phaseText = (p: RunPhase, L: Lx) => ({ upcoming: L("ยังไม่ถึงเวลา", "Upcoming", "未到时间"), open: L("รอทำ", "To do", "待办"), overdue: L("เลยกำหนด", "Overdue", "已逾期"), returned: L("ส่งกลับให้แก้", "Sent back", "退回修改"), submitted: L("รอตรวจ", "To review", "待审核"), reviewed: L("ตรวจแล้ว", "Reviewed", "已审核"), cancelled: L("ยกเลิก", "Cancelled", "已取消") })[p];
export const PHASE_TONE: Record<RunPhase, "neutral" | "info" | "danger" | "warn" | "brand" | "ok"> = { upcoming: "neutral", open: "info", overdue: "danger", returned: "warn", submitted: "brand", reviewed: "ok", cancelled: "neutral" };
export const PHASE_DOT: Record<RunPhase, string> = { upcoming: "border border-muted/60", open: "bg-info", overdue: "bg-danger", returned: "bg-warn", submitted: "bg-brand", reviewed: "bg-ok", cancelled: "bg-muted/40" };
export const typeText = (t: FieldType, L: Lx) => ({ section: L("หัวข้อ", "Heading", "标题"), note: L("ข้อความอธิบาย", "Text block", "说明文字"), image: L("รูปภาพ", "Image", "图片"), multi: L("เลือกได้หลายข้อ", "Checkboxes", "多选"), date: L("วันที่", "Date", "日期"), time: L("เวลา", "Time", "时间"), person: L("พนักงาน", "Person", "员工"), check: L("ผ่าน / ไม่ผ่าน", "Pass / fail", "合格/不合格"), score: L("ให้คะแนน", "Rating", "评分"), choice: L("เลือก 1 ข้อ", "Multiple choice", "单选"), number: L("ตัวเลข", "Number", "数字"), text: L("ข้อความ", "Text", "文字"), list: L("หลายบรรทัด", "List of lines", "多行列表"), photo: L("รูปถ่าย", "Photo", "照片"), auto: L("ระบบเติมให้", "Filled by system", "系统填写"), fixed: L("หัวหน้าตั้งไว้", "Set by manager", "主管设置"), calc: L("คำนวณ", "Calculated", "自动计算") })[t];
export const metricText = (m: Metric, L: Lx) => ({ sales: L("ยอดขายของวัน (บาท)", "Sales that day (฿)", "当日销售额（฿）"), bills: L("จำนวนบิลของวัน", "Bills that day", "当日单数"), visits: L("ลูกค้าเข้าร้าน (กลุ่ม)", "Visitor groups", "进店客流（组）"), rate: L("อัตราซื้อ (%)", "Conversion (%)", "成交率（%）"), ...reportMetricText(L) })[m];
export const dayText = (d: string, L: Lx) => `${L(WD_TH[dow(d)], WD_EN[dow(d)], WD_ZH[dow(d)])} ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
export const slotText = (r: Pick<FormRun, "starts_at" | "due_at">, L: Lx) => `${hm(r.starts_at)}–${bdate(r.due_at) !== bdate(r.starts_at) ? `${dayText(bdate(r.due_at), L)} ` : ""}${hm(r.due_at)}`;
export const runLink = (id: string) => `/pos/forms/${id}`;
/** ลิงก์ที่พนักงานเปิดกรอกได้เลยโดยไม่ผ่านเมนูของแอป (/f/<ฟอร์ม>) */
export const teamLink = (form: string, o: { branch?: string; run?: string } = {}) => `/f/${form}${o.run ? `?run=${o.run}` : o.branch ? `?b=${o.branch}` : ""}`;

/** ส่งเข้าแชท / คัดลอกลิงก์ — ผู้รับต้องล็อกอินและมีสิทธิ์ในสาขานั้น */
export function ShareButtons({ href, label, size = "sm", copy = href, noChat }: { href: string; label: string; size?: "sm" | "md"; /** ลิงก์ที่คัดลอก (ถ้าต่างจากที่ส่งในแชท) */ copy?: string; /** หน้าที่ไม่มีแชทของแอป */ noChat?: boolean }) {
  const L = useL(), emp = useSession((s) => s.employee), [ok, setOk] = useState(false);
  return (
    <span data-guide="form-share" className="inline-flex gap-1.5">
      {!noChat && (!emp || can(emp, "chat.use")) ? <Button size={size} onClick={() => openChat({ link: { href, label } })}><MessageCircle size={14} />{L("ส่งเข้าแชท", "Send in chat", "发到聊天")}</Button> : null}
      <Button size={size} onClick={() => void navigator.clipboard?.writeText(window.location.origin + copy).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => undefined)}>{ok ? <Check size={14} className="text-ok" /> : <Link2 size={14} />}{ok ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์", "Copy link", "复制链接")}</Button>
    </span>
  );
}
/** รูปประกอบฟอร์ม · t = รหัสลิงก์สาธารณะ (หน้าที่ไม่ล็อกอิน) */
export const assetUrl = (name: string, t?: string) => `/api/forms/asset?n=${name}${t ? `&t=${t}` : ""}`;
/** ย่อรูปจากกล้องก่อนส่ง (เน็ตหน้าร้านช้า) — ย่อไม่ได้ก็ส่งไฟล์เดิม */
export async function shrink(f: File): Promise<File> {
  if (f.size < 1_200_000 || !/jpe?g|png|webp/i.test(f.type)) return f;
  try {
    const b = await createImageBitmap(f, { imageOrientation: "from-image" }), k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement("canvas");
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); b.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return out && out.size < f.size ? new File([out], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}
export const formatText = (k: TextFormat | undefined, L: Lx) => (k ? { short: L("ข้อความสั้น", "Short text", "短文字"), phone: L("เบอร์โทร", "Phone number", "电话号码"), email: L("อีเมล", "Email", "邮箱"), link: L("ลิงก์", "Link", "链接") }[k] : L("ข้อความยาว", "Long text", "长文字"));
export const visText = (v: Visibility, L: Lx) => ({ me: L("เฉพาะฉัน", "Only me", "仅自己"), team: L("ทีม", "Team", "团队"), public: L("สาธารณะ", "Public", "公开") })[v];
/** คำตอบเป็นข้อความอ่านง่าย (ตารางคำตอบ · ไฟล์ส่งออก · ดูผล) */
export function answerText(f: FormField, a: Answer | undefined, L: Lx): string {
  const v = a?.v; if (v === undefined || v === null || v === "") return a?.files?.length ? L(`${a.files.length} รูป`, `${a.files.length} photos`, `${a.files.length} 张照片`) : "";
  if (f.type === "check") return ({ pass: L("ผ่าน", "Pass", "合格"), fail: L("ไม่ผ่าน", "Fail", "不合格"), na: L("ไม่เกี่ยว", "N/A", "不适用") } as Record<string, string>)[String(v)] ?? "";
  if (f.type === "person") return a?.t ?? "—";
  if (f.type === "date") return `${Number(String(v).slice(8, 10))}/${Number(String(v).slice(5, 7))}/${String(v).slice(0, 4)}`;
  if (f.type === "score") return `${v}/${f.max ?? 5}`;
  if (typeof v === "number" && f.pct) return `${(f.type === "calc" ? v * 100 : v).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
  if (typeof v === "number") return `${v.toLocaleString("en-US")}${f.unit ? ` ${f.unit}` : ""}`;
  return f.type === "multi" ? String(v).split("\n").join(", ") : String(v);
}
/** เดาชนิดคำตอบจากคำถามที่พิมพ์ (แค่แนะนำ ผู้ใช้กดเอง) */
export function guessType(label: string): { type: FieldType; format?: TextFormat } | null {
  const s = label.toLowerCase(), has = (r: RegExp) => r.test(s);
  if (s.trim().length < 3) return null;
  if (has(/อีเมล|e-?mail|邮箱/)) return { type: "text", format: "email" };
  if (has(/เบอร์|โทรศัพท์|phone|tel\b|电话|手机/)) return { type: "text", format: "phone" };
  if (has(/ลิงก์|ลิ้ง|\blink\b|\burl\b|链接/)) return { type: "text", format: "link" };
  if (has(/วันที่|วันไหน|เมื่อไ|\bdate\b|\bwhen\b|日期|哪天/)) return { type: "date" };
  if (has(/กี่โมง|เวลาใด|เวลาที่|^เวลา|what time|几点|时间/)) return { type: "time" };
  if (has(/พนักงานคน|ชื่อพนักงาน|ผู้รับผิดชอบ|ใครเป็น|ใครทำ|which staff|\bwho\b|负责人|哪位员工/)) return { type: "person" };
  if (has(/ถ่ายรูป|รูปถ่าย|แนบรูป|^รูป|ภาพถ่าย|photo|照片|拍照/)) return { type: "photo" };
  if (has(/เลือกได้หลาย|อะไรบ้าง|ข้อใดบ้าง|select all|哪些/)) return { type: "multi" };
  if (has(/คะแนน|พึงพอใจ|พอใจแค่ไหน|\brate\b|rating|满意|评分/)) return { type: "score" };
  if (has(/กี่|จำนวน|เท่าไ|how many|how much|多少|数量/)) return { type: "number" };
  if (has(/ครบไหม|ครบหรือ|เรียบร้อย|สะอาด|หรือไม่|หรือยัง|ใช้งานได้|是否/)) return { type: "check" };
  return null;
}
/** เหตุที่บางงานถูกข้ามตอนมอบ/คัดลอก */
export const skipText = (w: SkipWhy, n: number, L: Lx) => ({
  past: L(`ข้าม ${n} งานในวันหรือเวลาที่ผ่านมาแล้ว`, `${n} skipped: already past`, `跳过 ${n} 项：时间已过`), brand: L(`ข้าม ${n} สาขาที่ไม่ได้ขายแบรนด์นั้น`, `${n} skipped: branch doesn't sell that brand`, `跳过 ${n} 家：不销售该品牌`), exists: L(`${n} งานมีอยู่แล้ว`, `${n} already there`, `${n} 项已存在`), no_person: L(`ข้าม ${n} งานที่ไม่มีคนทำในสาขานั้น`, `${n} skipped: none of the people work there`, `跳过 ${n} 项：所选人员不在该店`),
  far: L(`ข้าม ${n} งานที่เกิน 60 วันข้างหน้า`, `${n} skipped: more than 60 days ahead`, `跳过 ${n} 项：超过 60 天`), form: L(`ข้าม ${n} งานที่แบบฟอร์มปิดใช้หรือเป็นเฉพาะเจ้าของ`, `${n} skipped: form is off or private`, `跳过 ${n} 项：表单已停用或仅自己可见`), scope: L(`ข้าม ${n} งานนอกขอบเขตของคุณ`, `${n} skipped: outside your access`, `跳过 ${n} 项：超出您的权限`), kind: L(`ข้าม ${n} รอบนับแบบเลือกรายการสินค้า`, `${n} skipped: counts of hand-picked items`, `跳过 ${n} 项：指定商品的盘点`),
})[w];
export const resultToast = (r: AssignResult, L: Lx) => ({ tone: r.added || r.joined ? "ok" as const : "warn" as const, title: r.added ? L(`มอบงานแล้ว ${r.added} งาน`, `${r.added} tasks assigned`, `已分派 ${r.added} 项`) : r.joined ? L("เพิ่มคนให้งานเดิมแล้ว", "People added to existing tasks", "已为现有任务添加人员") : L("ไม่มีงานใหม่", "Nothing new to add", "没有新任务"), body: [r.added && r.joined ? L(`เพิ่มคนให้งานเดิม ${r.joined} งาน`, `People added to ${r.joined} existing`, `为 ${r.joined} 项现有任务添加人员`) : "", ...r.skipped.map((x) => skipText(x.why, x.n, L))].filter(Boolean).join(" · ") || undefined });

/** ฐานข้อมูลยังไม่ลง 0181 */
export function NotReady({ n = "0181" }: { n?: string }) {
  const L = useL();
  return <div className="rounded-2xl border border-line bg-surface px-5 py-8 text-center"><p className="text-[14px] font-medium">{L("ส่วนนี้ยังไม่เปิดใช้", "This part isn't switched on yet", "该功能尚未启用")}</p><p className="text-[12.5px] text-muted mt-1">{L(`ผู้ดูแลระบบต้องอัปเดตฐานข้อมูล (${n}) ก่อน แล้วโหลดหน้านี้ใหม่`, `An admin needs to run database update ${n}, then reload this page`, `管理员需先执行数据库更新 ${n}，然后刷新页面`)}</p></div>;
}

const id = () => Math.random().toString(36).slice(2, 9);
export const newField = (type: FieldType): FormField => ({ id: id(), type, label: "", ...(asks({ type }) ? { required: true } : {}), ...(type === "check" || type === "score" ? { weight: 1 } : {}), ...(type === "score" ? { max: 5 } : {}), ...(type === "choice" || type === "multi" ? { options: ["", ""] } : {}), ...(type === "auto" ? { metric: "sales" as const } : {}) });
export const cloneField = (f: FormField): FormField => ({ ...f, id: id(), options: f.options ? [...f.options] : undefined, slot: undefined, cell: undefined, values: f.values ? { ...f.values } : undefined });
export type Starter = { key: string; name: string; about: string; fields: FormField[]; layout?: FormLayout; style?: FormStyle };
export function starters(L: Lx): Starter[] {
  const S = (label: string): FormField => ({ ...newField("section"), label }), C = (label: string, o: Partial<FormField> = {}): FormField => ({ ...newField("check"), label, ...o }), R = (label: string, o: Partial<FormField> = {}): FormField => ({ ...newField("score"), label, ...o }), P = (label: string): FormField => ({ ...newField("photo"), label }), T = (label: string, o: Partial<FormField> = {}): FormField => ({ ...newField("text"), label, ...o }), A = (metric: Metric): FormField => ({ ...newField("auto"), label: metricText(metric, L), metric });
  const demo = C(L("เครื่องโชว์เปิดใช้งานได้ครบ", "All display units work", "所有展示机可正常使用"), { weight: 2 });
  return [
    { key: "daily", layout: "daily_sales", style: "sheet", name: "Daily Sales Report", about: L("ยอดขาย เป้า และคาดการณ์มาเอง พนักงานกรอกลูกค้าเข้าร้านกับเหตุผล ส่งแล้วโหลดใบรายงานได้ทันที", "Sales, targets and forecast fill themselves in; staff add traffic and reasons, then download the report", "销售、目标与预测自动填写；员工填写客流与原因，提交后即可下载报告"), fields: dailyFields(L, newField, (m) => metricText(m, L)) },
    { key: "visit", name: L("ประเมินมาตรฐานสาขา", "Branch standards check", "门店标准评估"), about: L("หน้าร้าน สินค้าโชว์ การบริการ และความปลอดภัย", "Storefront, displays, service and safety", "店面、陈列、服务与安全"), fields: [
      S(L("หน้าร้านและความสะอาด", "Storefront and cleanliness", "店面与清洁")), C(L("พื้น ชั้นวาง และกระจกสะอาด", "Floor, shelves and glass are clean", "地面、货架、玻璃干净")), C(L("ป้ายไฟและไฟร้านติดครบ", "All signs and lights are on", "招牌与灯光全亮"), { photo_on_fail: true }), P(L("รูปหน้าร้านวันนี้", "Photo of the storefront today", "今日店面照片")),
      S(L("สินค้าโชว์", "Displays", "陈列")), demo, T(L("เครื่องไหนเสีย และแก้อย่างไร", "Which unit is broken and what was done?", "哪台故障？如何处理？"), { show_if_fail: demo.id }), C(L("ป้ายราคาและโปรตรงกับในระบบ", "Price and promo tags match the system", "价签与促销和系统一致"), { weight: 2, critical: true, photo_on_fail: true }), R(L("ความสวยงามของการจัดวาง", "Display quality", "陈列美观度")),
      S(L("การบริการ", "Service", "服务")), R(L("ทักทายและแนะนำสินค้า", "Greeting and product advice", "问候与商品介绍"), { weight: 2 }), C(L("พนักงานแต่งกายตามมาตรฐาน", "Staff uniform is correct", "员工着装符合标准")),
      S(L("ความปลอดภัย", "Safety", "安全")), C(L("ทางหนีไฟและถังดับเพลิงไม่ถูกบัง", "Exits and extinguishers are clear", "安全出口与灭火器无遮挡"), { critical: true, photo_on_fail: true }), T(L("ข้อเสนอแนะเพิ่มเติม", "Other suggestions", "其他建议"), { required: false })] },
    { key: "open", name: L("เช็กเปิดร้าน", "Opening checklist", "开店检查"), about: L("ทำก่อนเปิดร้านทุกเช้า ไม่เกิน 3 นาที", "Before opening each morning, under 3 minutes", "每天开店前，3 分钟内完成"), fields: [
      C(L("เปิดไฟ แอร์ และป้ายหน้าร้านครบ", "Lights, air-con and sign are on", "灯光、空调、招牌已开")), C(L("เครื่องโชว์ชาร์จเต็มและเปิดใช้งานได้", "Display units are charged and running", "展示机已充电并可用")), C(L("เครื่องขาย เครื่องพิมพ์ และ EDC ใช้งานได้", "POS, printer and EDC work", "收银机、打印机、EDC 正常"), { critical: true }), C(L("เงินทอนครบตามที่กำหนด", "Change float is complete", "备用零钱齐全")), P(L("รูปหน้าร้านพร้อมเปิด", "Photo of the store ready to open", "准备营业的店面照片")), T(L("มีอะไรต้องแจ้งหัวหน้าไหม", "Anything to tell your manager?", "有需要告知主管的事吗？"), { required: false })] },
    { key: "close", name: L("เช็กปิดร้าน + สรุปวัน", "Closing checklist and day summary", "闭店检查与当日总结"), about: L("ระบบเติมยอดขายและลูกค้าเข้าร้านให้", "Sales and visitors are filled in for you", "系统自动填写销售额与客流"), fields: [
      S(L("สรุปวันนี้", "Today", "今日汇总")), A("sales"), A("bills"), A("visits"), A("rate"), T(L("วันนี้ลูกค้าถามหาอะไรบ่อยที่สุด", "What did customers ask for most?", "今天顾客最常问什么？")), T(L("ทำไมยอดดีหรือไม่ดีกว่าปกติ", "Why was today better or worse than usual?", "今天为何比平时好或差？"), { required: false }),
      S(L("ก่อนปิดร้าน", "Before closing", "闭店前")), C(L("เก็บเครื่องโชว์และล็อกตู้แล้ว", "Displays stored and cabinets locked", "展示机已收好并锁柜"), { critical: true, photo_on_fail: true }), C(L("ปิดกะและนับเงินตรง", "Shift closed and cash matches", "已交班且现金相符"), { weight: 2 }), C(L("ปิดไฟ แอร์ และล็อกร้าน", "Lights and air-con off, store locked", "关灯、关空调并锁门")), P(L("รูปร้านหลังปิด", "Photo after closing", "闭店后照片"))] },
  ];
}
