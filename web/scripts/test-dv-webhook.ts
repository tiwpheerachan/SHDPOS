// Webhook Dataverse: เส้นทางรับจริง (ลายเซ็น/ซ้ำ/รูปแบบ) กับฐานจำลอง · การรวมข้อความ · เมนูหมวด — ไม่แตะระบบจริง
import { randomBytes } from "node:crypto";
import { Webhook } from "standardwebhooks";
const sec = "whsec_" + randomBytes(24).toString("base64");
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "http://fake.local", SUPABASE_SERVICE_ROLE_KEY: "x", DATAVERSE_WEBHOOK_SECRET: sec, DATAVERSE_API_KEY: "" });
const inbox = new Map<string, unknown>(); let down = false;
globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
  if (down) return new Response(JSON.stringify({ message: "down" }), { status: 500 });
  const b = JSON.parse(String(init?.body)); if (inbox.has(b.id)) return new Response(JSON.stringify({ code: "23505", message: "dup" }), { status: 409 });
  inbox.set(b.id, b); return new Response(null, { status: 201 });
}) as typeof fetch;
let n = 0; const eq = (m: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องเป็น ${JSON.stringify(b)}`); n++; };
async function main() {
  const { POST } = await import("../src/app/api/webhooks/dataverse/route");
  const { parseDvEvent, planDvEvents } = await import("../src/lib/server/dv-events");
  const { menuOf, inMenu, NO_CAT } = await import("../src/lib/menu-categories");
  const body = JSON.stringify({ type: "product.updated", timestamp: new Date().toISOString(), data: { product_id: "opshub-1", changed: ["name"] } });
  const send = async (id: string, b = body, key = sec, at = new Date()) => { const r = await POST(new Request("http://x/api/webhooks/dataverse", { method: "POST", body: b, headers: { "webhook-id": id, "webhook-timestamp": String(Math.floor(at.getTime() / 1000)), "webhook-signature": new Webhook(key).sign(id, at, b) } }) as never); return [r.status, (await r.json()).status ?? null]; };
  eq("รับใหม่", await send("m1"), [200, "accepted"]); eq("ซ้ำ", await send("m1"), [200, "duplicate"]);
  eq("ลายเซ็นผิด", await send("m2", body, "whsec_" + randomBytes(24).toString("base64")), [401, null]);
  eq("เก่าเกิน 5 นาที", await send("m3", body, sec, new Date(Date.now() - 6 * 60_000)), [401, null]);
  eq("รูปแบบผิด", await send("m4", "[]"), [400, null]); eq("ข้อความทดสอบไม่มี data", await send("m5", '{"type":"webhook.test"}'), [200, "accepted"]);
  down = true; eq("ฐานล่ม → ให้ส่งใหม่", await send("m6"), [503, null]); down = false; eq("เก็บเฉพาะที่ผ่าน", [...inbox.keys()], ["m1", "m5"]);
  process.env.DATAVERSE_WEBHOOK_SECRET = ""; eq("ยังไม่ตั้ง secret", await send("m7"), [503, null]);
  eq("json เสีย", parseDvEvent("{", "x"), null);
  eq("สินค้า = ทั้งชุด", planDvEvents(["product.updated", "brand.updated"]), { full: true, parts: [] });
  eq("เฉพาะส่วน", planDvEvents(["brand.updated", "place.updated", "category.updated", "brand.updated"]), { full: false, parts: ["categories", "brands", "places"] }); eq("ไม่รู้จัก", planDvEvents(["webhook.test"]), { full: false, parts: [] });
  const c = (id: string, name: string, parent_name: string) => ({ id, parent_id: null, level: 2, name, name_th: null, name_en: name, name_zh: null, parent_name });
  const cats = new Map([c("a", "Others", "Home"), c("b", "Others", "Pets"), c("d", "Vacuum", "Home")].map((x) => [x.id, x]));
  const ps = [{ menu_l2: "a" }, { menu_l2: "b" }, { menu_l2: "d", menu_l3: "r" }, { menu_l2: "d" }, { menu_l2: null }, {}];
  eq("เมนู L2", menuOf(ps, cats, "menu_l2", (x) => x.name_en, "ไม่จัดหมวด"), [{ id: "d", label: "Vacuum", n: 2 }, { id: "a", label: "Others (Home)", n: 1 }, { id: "b", label: "Others (Pets)", n: 1 }, { id: NO_CAT, label: "ไม่จัดหมวด", n: 2 }]);
  eq("กรอง", [ps.filter((p) => inMenu(p, "all", "all")).length, ps.filter((p) => inMenu(p, "d", "all")).length, ps.filter((p) => inMenu(p, "d", "r")).length, ps.filter((p) => inMenu(p, "d", NO_CAT)).length, ps.filter((p) => inMenu(p, NO_CAT, "all")).length], [6, 2, 1, 1, 2]);
  console.log(`PASS ${n} ข้อ`); process.exit(0);
}
void main().catch((e) => { console.error(e); process.exit(1); });
