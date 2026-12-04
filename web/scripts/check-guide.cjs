// ตรวจคู่มือในแอป: ทุกขั้นที่ชี้ target ต้องมี data-guide="…" อยู่จริงในโค้ด · ข้อความครบ 3 ภาษา · id ไม่ซ้ำ · path/start เป็นหน้าที่มีจริง
//   node scripts/check-guide.cjs   (exit 1 ถ้ามีปัญหา)
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "../src");
const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|jsx?)$/.test(e.name)) files.push(p); } }; walk(src);
const anchors = new Set();
for (const f of files) for (const m of fs.readFileSync(f, "utf8").matchAll(/data-guide=(?:"([^"]+)"|\{`([^`]+)`\}|\{"([^"]+)"\})/g)) anchors.add(m[1] ?? m[2] ?? m[3]);
const pages = new Set(); const pw = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) pw(path.join(d, e.name), `${rel}/${e.name}`); else if (e.name === "page.tsx") pages.add(rel || "/"); } }; pw(path.join(src, "app"), "");
const ts = require("typescript");
const problems = []; let topics = 0, steps = 0; const ids = new Set();
for (const f of fs.readdirSync(path.join(src, "lib/guide/topics"))) {
  const code = ts.transpile(fs.readFileSync(path.join(src, "lib/guide/topics", f), "utf8"), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 });
  const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, () => ({}));
  for (const list of Object.values(m.exports)) for (const t of list) {
    topics++; const at = `${f}:${t.id}`;
    if (ids.has(t.id)) problems.push(`${at} id ซ้ำ`); ids.add(t.id);
    const chk3 = (x, w) => { if (!Array.isArray(x) || x.length !== 3 || x.some((s) => typeof s !== "string" || !s.trim())) problems.push(`${at} ${w} ต้องมี 3 ภาษาครบ`); else if (/[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(x[1]) || /[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(x[2])) problems.push(`${at} ${w} ช่อง en/zh ยังเป็นไทย`); };
    chk3(t.title, "title"); chk3(t.summary, "summary");
    const pg = (p) => { const b = p.split("?")[0].replace(/\/$/, "") || "/"; if (!pages.has(b)) problems.push(`${at} หน้า ${p} ไม่มีจริง`); };
    pg(t.start); t.pages.forEach(pg);
    if (!t.steps?.length) problems.push(`${at} ไม่มีขั้นตอน`);
    t.steps.forEach((s, i) => { steps++; chk3(s.title, `ขั้น ${i + 1} title`); chk3(s.body, `ขั้น ${i + 1} body`); if (s.tip) chk3(s.tip, `ขั้น ${i + 1} tip`); if (s.path) pg(s.path); if (s.target && !anchors.has(s.target)) problems.push(`${at} ขั้น ${i + 1}: ไม่พบ data-guide="${s.target}" ในโค้ด`); });
  }
}
console.log(`คู่มือ: ${topics} เรื่อง · ${steps} ขั้นตอน · จุดชี้ในโค้ด ${anchors.size} จุด`);
if (problems.length) { console.log(problems.map((p) => "  ✗ " + p).join("\n")); process.exit(1); } else console.log("✓ ผ่าน");
