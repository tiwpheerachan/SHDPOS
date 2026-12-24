// ตรวจคู่มือในแอป: ทุกขั้นที่ชี้ target ต้องมี data-guide="…" อยู่จริงในโค้ด · ข้อความครบ 3 ภาษา · id ไม่ซ้ำ · path/start เป็นหน้าที่มีจริง
//   node scripts/check-guide.cjs   (exit 1 ถ้ามีปัญหา)
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "../src");
const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|jsx?)$/.test(e.name)) files.push(p); } }; walk(src);
const anchors = new Set();
for (const f of files) for (const m of fs.readFileSync(f, "utf8").matchAll(/data-guide=(?:"([^"]+)"|\{`([^`]+)`\}|\{"([^"]+)"\})|"data-guide":\s*"([^"]+)"|data-guide=\{[^{}]*?\?\s*"([^"]+)"\s*:\s*undefined\}|<AnchoredPopover[^>]*?\bguide="([^"]+)"/g)) anchors.add(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6]);
const pages = new Set(); const pw = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) pw(path.join(d, e.name), `${rel}/${e.name}`); else if (e.name === "page.tsx") pages.add(rel || "/"); } }; pw(path.join(src, "app"), "");
const ts = require("typescript");
const problems = []; let topics = 0, steps = 0; const ids = new Set();
// คีย์ demo ที่ลงทะเบียนไว้ (components/guide/demos/*.tsx — คีย์ใน object *_DEMOS)
const demoKeys = new Set();
for (const f of fs.readdirSync(path.join(src, "components/guide/demos")).filter((f) => /\.tsx$/.test(f) && !/^(index|kit)\.tsx$/.test(f))) {
  const t = fs.readFileSync(path.join(src, "components/guide/demos", f), "utf8"); const m = t.match(/_DEMOS[^=]*=\s*\{([\s\S]*?)\n\};/);
  if (m) for (const k of m[1].matchAll(/^\s*"?([a-z0-9-]+)"?\s*:/gm)) demoKeys.add(k[1]);
}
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
    t.steps.forEach((s, i) => { steps++; chk3(s.title, `ขั้น ${i + 1} title`); chk3(s.body, `ขั้น ${i + 1} body`); if (s.tip) chk3(s.tip, `ขั้น ${i + 1} tip`); if (s.path) pg(s.path); if (s.target && !anchors.has(s.target)) problems.push(`${at} ขั้น ${i + 1}: ไม่พบ data-guide="${s.target}" ในโค้ด`); for (const o of s.open ?? []) if (!anchors.has(o.replace(/>dbl$/, "").split("@")[0])) problems.push(`${at} ขั้น ${i + 1}: open ไม่พบ data-guide="${o}" ในโค้ด`); if (s.demo && !demoKeys.has(s.demo)) problems.push(`${at} ขั้น ${i + 1}: ไม่พบตัวอย่างหน้าจอ demo "${s.demo}"`); });
  }
}
// ── ข้อสอบมาตรฐาน (src/lib/guide/quiz/*.ts ยกเว้น types/index) ──
let qn = 0, qOrder = 0; const qTopics = new Set();
for (const f of fs.readdirSync(path.join(src, "lib/guide/quiz")).filter((f) => !/^(types|index)\.ts$/.test(f))) {
  const code = ts.transpile(fs.readFileSync(path.join(src, "lib/guide/quiz", f), "utf8"), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 });
  const m = { exports: {} }; new Function("module", "exports", "require", code)(m, m.exports, () => ({}));
  for (const [tid, qs] of Object.entries(m.exports.BANK ?? {})) {
    const at = `quiz/${f}:${tid}`; if (!ids.has(tid)) problems.push(`${at} ไม่มีหัวข้อคู่มือ id นี้`); qTopics.add(tid);
    qs.forEach((q, i) => {
      qn++; if (q.type === "order") qOrder++; const w = `${at} ข้อ ${i + 1}`;
      const c3 = (x, k) => { if (!Array.isArray(x) || x.length !== 3 || x.some((s) => typeof s !== "string" || !s.trim())) problems.push(`${w} ${k} ต้องมี 3 ภาษาครบ`); else if (/[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(x[1]) || /[\u0E01-\u0E3A\u0E40-\u0E5B]/.test(x[2])) problems.push(`${w} ${k} ช่อง en/zh ยังเป็นไทย`); };
      c3(q.q, "คำถาม"); c3(q.explain, "เฉลย");
      if (q.type === "order") {
        if (!Array.isArray(q.items) || q.items.length < 3 || q.items.length > 6) problems.push(`${w} ข้อเรียงลำดับต้องมี 3–6 ขั้น`); else q.items.forEach((c, j) => c3(c, `ขั้น ${j + 1}`));
      } else {
        if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 5) problems.push(`${w} ตัวเลือกต้อง 2–5 ข้อ`); else q.choices.forEach((c, j) => c3(c, `ตัวเลือก ${j + 1}`));
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.choices?.length ?? 0)) problems.push(`${w} answer ไม่ถูกต้อง`);
      }
    });
  }
}
// สารบัญที่หน้าเว็บใช้ต้องตรงกับเนื้อหาจริง
const gi = require("./gen-guide-index.cjs");
if (!fs.existsSync(gi.out) || fs.readFileSync(gi.out, "utf8") !== gi.build()) problems.push("สารบัญคู่มือไม่ตรงกับเนื้อหา — รัน node scripts/gen-guide-index.cjs แล้ว commit ไฟล์ index.generated.ts");
console.log(`ข้อสอบ: ${qn} ข้อ (เรียงลำดับ ${qOrder}) · ครอบคลุม ${qTopics.size}/${ids.size} เรื่อง`);
console.log(`คู่มือ: ${topics} เรื่อง · ${steps} ขั้นตอน · จุดชี้ในโค้ด ${anchors.size} จุด`);
if (problems.length) { console.log(problems.map((p) => "  ✗ " + p).join("\n")); process.exit(1); } else console.log("✓ ผ่าน");
