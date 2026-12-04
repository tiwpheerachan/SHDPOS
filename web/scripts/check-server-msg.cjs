// ตรวจข้อความไทยในโค้ดฝั่งเซิร์ฟเวอร์ (src/app/api, src/lib/server, src/lib/catalog) ที่ยังไม่มีคำแปลใน server-msg-data.ts
//   node scripts/check-server-msg.cjs [--json out.json]  → รายการที่ขาด (ข้อความ error ที่ผู้ใช้เห็นควรมีคำแปล)
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../src");
const data = fs.readFileSync(path.join(root, "lib/i18n/server-msg-data.ts"), "utf8");
const have = new Set(Object.keys(JSON.parse(data.match(/= (\{[\s\S]*\});\s*$/)[1])));
const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.ts$/.test(e.name)) files.push(p); } };
["app/api", "lib/server", "lib/catalog"].forEach((d) => fs.existsSync(path.join(root, d)) && walk(path.join(root, d)));
const miss = new Map();
for (const f of files) {
  const s = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  for (const m of s.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    const raw = m[1] ?? m[2]; if (!/[ก-๛]/.test(raw)) continue;
    let k = m[1] != null ? JSON.parse(`"${m[1]}"`) : m[2];
    if (have.has(k)) continue;
    if (!miss.has(k)) miss.set(k, path.relative(root, f));
  }
}
console.log(`ข้อความไทยฝั่งเซิร์ฟเวอร์ที่ยังไม่มีคำแปล: ${miss.size} (มีคำแปลแล้ว ${have.size})`);
const out = process.argv.indexOf("--json"); if (out > 0) fs.writeFileSync(process.argv[out + 1], JSON.stringify([...miss.keys()], null, 0));
else for (const [k, f] of [...miss].slice(0, 30)) console.log(" ", f, "·", k.slice(0, 90));
