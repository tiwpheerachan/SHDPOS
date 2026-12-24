#!/usr/bin/env node
// =====================================================================
// ตรวจ "มาตรฐานหน้าหลังบ้าน" (docs/PAGE_STANDARD.md) — รัน: node scripts/check-page-standard.cjs [--strict]
//   ไล่ทุกหน้าใน src/app/admin/** (รวมคอมโพเนนต์ที่หน้านั้น import จาก components/admin ชั้นเดียว) แล้วรายงานว่ามีครบไหม:
//     ขอบ = p-4 sm:p-6 · มุมมอง = PageViews/viewsReport/SheetViewTabs · แชร์ = ShareCenter/PageViews/viewsReport
//     เจาะ = SalesDrill/DrillDrawer/onDrill · Excel = downloadExcel/ExportShareBar · 3 ภาษา = L(/tr(/t.
//   หน้าที่เป็นรายงาน/แดชบอร์ด (REPORT_PAGES) ต้องมีมุมมอง+แชร์+เจาะ · --strict = ออก code 1 ถ้าหน้ารายงานขาด
// =====================================================================
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const adminDir = path.join(root, "src/app/admin");
const compDir = path.join(root, "src/components/admin");

// หน้าที่แสดงตัวเลข/รายงาน → บังคับมุมมอง + แชร์ + เจาะที่มา
// (coupons/employees = หน้าพาไปที่อื่น · serials = เครื่องมือสแกนรายชิ้น มีลิงก์ ?sn= แทนมุมมอง)
const REPORT_PAGES = new Set([".", "sales", "insights", "finance", "customers", "inventory", "campaigns", "payments", "transfers", "loyalty", "activity", "compare", "commission", "returns", "discounts"]);
const CHECKS = {
  padding: /p-4 sm:p-6|p-3 sm:p-5/,
  views: /PageViews|viewsReport=|SheetViewTabs|DashboardView|\/api\/admin\/ai-dashboards/,
  share: /ShareCenter|PageViews|viewsReport=|SheetViewTabs|DashboardView|ExportShareBar/,
  drill: /SalesDrill|LoyaltyDrill|DrillDrawer|onDrill|DashboardView|setDetailId\(|setOpenId\(|setDetail\(|setExpanded\(|setReconKey\(|setTrace\(/, // กดเจาะ/กดแถวดูรายละเอียดที่มา
  excel: /downloadExcel|ExportShareBar|exportXlsx|\.xls/,
  i18n: /\bL\(|\btr\(|\bt\.[a-z]/,
};

function pages(dir, rel = ".") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...pages(path.join(dir, e.name), rel === "." ? e.name : `${rel}/${e.name}`));
    else if (e.name === "page.tsx") out.push({ rel, file: path.join(dir, e.name) });
  }
  return out;
}
function sourceOf(file) {
  let src = fs.readFileSync(file, "utf8");
  for (const m of src.matchAll(/(?:from |import\()"@\/components\/admin\/([\w-]+)"/g)) {
    if (["filters", "page-views", "share-center", "dropdown-filter"].includes(m[1])) continue; // ไฟล์ที่นิยามตัวมาตรฐานเอง ไม่นับ
    const f = path.join(compDir, `${m[1]}.tsx`);
    if (fs.existsSync(f)) src += "\n" + fs.readFileSync(f, "utf8");
  }
  return src;
}

const rows = pages(adminDir).sort((a, b) => a.rel.localeCompare(b.rel)).map(({ rel, file }) => {
  const src = sourceOf(file);
  const r = Object.fromEntries(Object.entries(CHECKS).map(([k, re]) => [k, re.test(src)]));
  const report = REPORT_PAGES.has(rel);
  const missing = report ? ["views", "share", "drill"].filter((k) => !r[k]) : [];
  return { rel, report, ...r, missing };
});

const mark = (b) => (b ? "✓" : "·");
console.log("หน้า".padEnd(22) + "รายงาน ขอบ มุมมอง แชร์ เจาะ Excel 3ภาษา  ขาด (หน้ารายงาน)");
for (const r of rows) console.log(`${(r.rel === "." ? "/admin" : r.rel).padEnd(22)}${(r.report ? "★" : " ").padEnd(7)}${mark(r.padding).padEnd(4)}${mark(r.views).padEnd(7)}${mark(r.share).padEnd(5)}${mark(r.drill).padEnd(5)}${mark(r.excel).padEnd(6)}${mark(r.i18n).padEnd(7)}${r.missing.join(", ")}`);
const bad = rows.filter((r) => r.missing.length);
const done = rows.filter((r) => r.report && !r.missing.length).length;
console.log(`\nหน้ารายงานผ่านมาตรฐาน ${done}/${rows.filter((r) => r.report).length}` + (bad.length ? ` · ยังขาด: ${bad.map((r) => (r.rel === "." ? "/admin" : r.rel)).join(", ")}` : ""));
if (process.argv.includes("--strict") && bad.length) process.exit(1);
