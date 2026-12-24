// สร้างสารบัญคู่มือ (ไม่มีเนื้อหาแต่ละขั้น) ให้หน้าเว็บโหลดเบา → src/lib/guide/index.generated.ts
//   node scripts/gen-guide-index.cjs   (รันทุกครั้งที่เพิ่ม/แก้ชื่อหัวข้อหรือจำนวนขั้น · check-guide.cjs ตรวจให้ว่าตรงกัน)
const fs = require("fs"), path = require("path"), ts = require("typescript");
const dir = path.join(__dirname, "../src/lib/guide"), out = path.join(dir, "index.generated.ts");
const run = (file, req) => { const m = { exports: {} }; new Function("module", "exports", "require", ts.transpile(fs.readFileSync(file, "utf8"), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }))(m, m.exports, req); return m.exports; };
function build() {
  const from = new Map();
  const reg = run(path.join(dir, "registry.ts"), (n) => { if (!n.startsWith("./topics/")) return {}; const f = n.slice(9), x = run(path.join(dir, "topics", `${f}.ts`), () => ({})); for (const l of Object.values(x)) for (const t of l) from.set(t.id, f); return x; });
  const rows = reg.GUIDE_TOPICS.map(({ steps, ...t }) => "  " + JSON.stringify({ ...t, step_count: steps.length, file: from.get(t.id) }) + ",");
  const files = [...new Set(from.values())].sort();
  return `// สร้างโดย scripts/gen-guide-index.cjs — อย่าแก้มือ\nimport type { GuideTopic, GuideTopicInfo } from "./types";\n\nexport const GUIDE_INDEX: GuideTopicInfo[] = [\n${rows.join("\n")}\n];\n\nexport const TOPIC_FILES: Record<string, () => Promise<Record<string, GuideTopic[]>>> = {\n${files.map((f) => `  ${JSON.stringify(f)}: () => import("./topics/${f}"),`).join("\n")}\n};\n`;
}
module.exports = { build, out };
if (require.main === module) { fs.writeFileSync(out, build()); console.log("เขียน", path.relative(process.cwd(), out)); }
