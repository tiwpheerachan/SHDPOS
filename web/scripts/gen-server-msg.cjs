// สร้าง src/lib/i18n/server-msg-data.ts จากไฟล์คำแปล JSON { "ข้อความไทย": ["English", "中文"] }
//   node scripts/gen-server-msg.cjs <msg_tx.json>   (รวมกับของเดิม — คำแปลใหม่ทับคำเดิม)
//   ข้อความไทยใหม่ใน API: เพิ่มคำแปลใน JSON แล้วรันใหม่ (ไม่มีคำแปล = แสดงภาษาไทยเดิม)
const fs = require("fs"), path = require("path");
const out = path.join(__dirname, "../src/lib/i18n/server-msg-data.ts");
let cur = {};
try { const m = fs.readFileSync(out, "utf8").match(/= (\{[\s\S]*\});\s*$/); if (m) cur = JSON.parse(m[1]); } catch {}
const add = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : {};
const all = { ...cur, ...add };
const keys = Object.keys(all).filter((k) => /[ก-๛]/.test(k) && Array.isArray(all[k]) && all[k][0]).sort();
const obj = Object.fromEntries(keys.map((k) => [k, [String(all[k][0]), String(all[k][1] ?? "")]]));
fs.writeFileSync(out, `// สร้างอัตโนมัติ — scripts/gen-server-msg.cjs (อย่าแก้มือ) · ${keys.length} ข้อความ\nexport const SERVER_MSG: Record<string, [string, string]> = ${JSON.stringify(obj, null, 0).replace(/\],"/g, '],\n"')};\n`);
console.log("server-msg-data.ts:", keys.length, "ข้อความ");
