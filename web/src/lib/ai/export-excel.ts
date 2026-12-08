// ส่งออกแดชบอร์ดเป็น Excel (HTML→.xls, ไม่ต้องลง lib; BOM utf-8 รองรับไทย)
//   ใช้ร่วมกันระหว่างหน้า /admin/insights และ /dashboard
import { METRIC_LABEL, isPctMetric, type View, type Widget, type WidgetData, type Metric } from "@/lib/ai/engine";

type Loc = "th" | "en" | "zh";
const L = (l: Loc, th: string, en: string, zh: string) => (l === "th" ? th : l === "zh" ? zh : en);
const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// ตัวเลขดิบสำหรับ Excel (คำนวณต่อได้) — metric อัตราส่วนแนบหน่วย % ไว้อ่านง่าย
const num = (m: Metric, n: number) => (isPctMetric(m) ? `${Math.round(n * 10) / 10}%` : String(Math.round(n * 100) / 100));
// ตัวเลข/ชื่อ ตามตัววัดของ widget (รองรับสูตร)
const numW = (w: Widget, n: number) => w.formula ? (w.formula.fmt === "pct" ? `${Math.round(n * 10) / 10}%` : String(Math.round(n * 100) / 100)) : num(w.metric, n);
const pct = (cur: number, prev?: number) => (prev == null || prev === 0 ? "" : `${Math.round(((cur - prev) / prev) * 1000) / 10}%`);

export function exportExcel(view: View, dataMap: Map<string, WidgetData>, locale: Loc) {
  const mL = (m: Metric) => METRIC_LABEL[m][locale];
  const mLW = (w: Widget) => w.formula?.name || METRIC_LABEL[w.metric][locale];
  const DAYS = L(locale, "อา,จ,อ,พ,พฤ,ศ,ส", "Sun,Mon,Tue,Wed,Thu,Fri,Sat", "日,一,二,三,四,五,六").split(",");

  let h = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>table{border-collapse:collapse;margin:0 0 18px}td,th{border:1px solid #d8d8d8;padding:4px 10px;font-family:'Noto Sans Thai',sans-serif;font-size:12px}th{background:#132436;color:#fff;text-align:left;font-weight:600}h2{font-family:sans-serif}h3{font-family:sans-serif;margin:14px 0 6px}</style></head><body>`;
  h += `<h2>${esc(view.name)}</h2>`;
  h += `<p style="font-family:sans-serif;font-size:11px;color:#777">${esc(L(locale, "ส่งออกเมื่อ", "Exported", "导出于"))} ${new Date().toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB")}</p>`;

  // ── KPI (ตารางสรุปบน) ──
  const kpis = view.widgets.filter((w) => w.viz === "kpi");
  if (kpis.length) {
    h += `<table><tr>${kpis.map((w) => `<th>${esc(w.title || mLW(w))}</th>`).join("")}</tr>`;
    h += `<tr>${kpis.map((w) => `<td>${numW(w, dataMap.get(w.id)?.total ?? 0)}</td>`).join("")}</tr>`;
    // แถว Δ% เทียบช่วงก่อน (เมื่อมีข้อมูลช่วงก่อน)
    if (kpis.some((w) => dataMap.get(w.id)?.totalPrev != null)) {
      h += `<tr>${kpis.map((w) => { const d = dataMap.get(w.id); const p = pct(d?.total ?? 0, d?.totalPrev); return `<td style="color:#888">${p ? `Δ ${p}` : "—"}</td>`; }).join("")}</tr>`;
    }
    h += `</table>`;
  }

  // ── กราฟ/ตารางราย widget ──
  for (const w of view.widgets.filter((w) => w.viz !== "kpi")) {
    const d = dataMap.get(w.id);
    if (!d) continue;
    h += `<h3>${esc(w.title || mLW(w))}</h3>`;

    // stacked — ตารางมิติหลัก × series ซ้อน
    if (w.viz === "stacked" && d.stacked) {
      const { series, data } = d.stacked;
      if (!data.length) { h += `<p style="font-family:sans-serif;font-size:11px;color:#999">${esc(L(locale, "ไม่มีข้อมูล", "No data", "无数据"))}</p>`; continue; }
      h += `<table><tr><th>${esc(mLW(w))}</th>${series.map((s) => `<th>${esc(s.label)}</th>`).join("")}</tr>`;
      for (const r of data) h += `<tr><td>${esc(r.label)}</td>${series.map((s) => `<td>${typeof r[s.key] === "number" ? numW(w, r[s.key] as number) : ""}</td>`).join("")}</tr>`;
      h += `</table>`;
      continue;
    }
    // scatter — ตาราง x/y
    if (w.viz === "scatter" && d.points) {
      if (!d.points.length) { h += `<p style="font-family:sans-serif;font-size:11px;color:#999">${esc(L(locale, "ไม่มีข้อมูล", "No data", "无数据"))}</p>`; continue; }
      const my = d.metricY ?? w.metric;
      h += `<table><tr><th>${esc(L(locale, "รายการ", "Item", "项目"))}</th><th>${esc(mLW(w))} (x)</th><th>${esc(mL(my))} (y)</th><th>${esc(L(locale, "บิล", "Bills", "单"))}</th></tr>`;
      for (const p of d.points) h += `<tr><td>${esc(p.label)}</td><td>${numW(w, p.x)}</td><td>${num(my, p.y)}</td><td>${p.z}</td></tr>`;
      h += `</table>`;
      continue;
    }
    // heatmap — ตารางวัน×ชั่วโมง
    if (w.viz === "heatmap" && d.matrix) {
      const cols = d.cols ?? [];
      const rowsLabel = d.rowsLabel ?? DAYS;
      h += `<table><tr><th></th>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>`;
      d.matrix.forEach((row, ri) => {
        h += `<tr><th>${esc(rowsLabel[ri] ?? ri)}</th>${row.map((v) => `<td>${v ? numW(w, v) : ""}</td>`).join("")}</tr>`;
      });
      h += `</table>`;
      continue;
    }

    if (!d.rows.length) { h += `<p style="font-family:sans-serif;font-size:11px;color:#999">${esc(L(locale, "ไม่มีข้อมูล", "No data", "无数据"))}</p>`; continue; }

    const cmp = !!w.compare && d.rows.some((r) => r.prev != null);
    h += `<table><tr><th>${esc(L(locale, "รายการ", "Item", "项目"))}</th><th>${esc(mLW(w))}</th>`;
    if (cmp) h += `<th>${esc(L(locale, "ช่วงก่อน", "Previous", "上期"))}</th><th>Δ%</th>`;
    h += `<th>${esc(L(locale, "ชิ้น", "Units", "件"))}</th><th>${esc(L(locale, "บิล", "Bills", "单"))}</th></tr>`;
    for (const r of d.rows) {
      h += `<tr><td>${esc(r.label)}</td><td>${numW(w, r.value)}</td>`;
      if (cmp) h += `<td style="color:#888">${r.prev != null ? numW(w, r.prev) : "—"}</td><td style="color:#888">${pct(r.value, r.prev) || "—"}</td>`;
      h += `<td>${r.qty}</td><td>${r.orders}</td></tr>`;
    }
    h += `</table>`;
  }

  h += `</body></html>`;
  const blob = new Blob(["﻿" + h], { type: "application/vnd.ms-excel;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${(view.name || "dashboard").replace(/[\\/:*?"<>|]/g, "_")}.xls`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── ชุดข้อมูลแบบแบน (1 ตาราง) สำหรับ "เปิดใน Excel ของแอป" — ตัวเลขเดียวกับไฟล์ Excel ด้านบน ──
export type DashSheetRow = { card: string; item: string; measure: string; value: string; prev: string; change: string; qty: string; orders: string };
export function dashboardSheet(view: View, dataMap: Map<string, WidgetData>, locale: Loc) {
  const mL = (m: Metric) => METRIC_LABEL[m][locale];
  const mLW = (w: Widget) => w.formula?.name || METRIC_LABEL[w.metric][locale];
  const DAYS = L(locale, "อา,จ,อ,พ,พฤ,ศ,ส", "Sun,Mon,Tue,Wed,Thu,Fri,Sat", "日,一,二,三,四,五,六").split(",");
  const rows: DashSheetRow[] = [];
  const push = (r: Partial<DashSheetRow> & { card: string }) => rows.push({ item: "", measure: "", value: "", prev: "", change: "", qty: "", orders: "", ...r });
  for (const w of view.widgets.filter((x) => x.viz === "kpi")) {
    const d = dataMap.get(w.id);
    push({ card: w.title || mLW(w), item: L(locale, "รวม", "Total", "合计"), measure: mLW(w), value: numW(w, d?.total ?? 0), prev: d?.totalPrev != null ? numW(w, d.totalPrev) : "", change: pct(d?.total ?? 0, d?.totalPrev) });
  }
  for (const w of view.widgets.filter((x) => x.viz !== "kpi")) {
    const d = dataMap.get(w.id);
    if (!d) continue;
    const card = w.title || mLW(w);
    if (w.viz === "stacked" && d.stacked) {
      for (const r of d.stacked.data) for (const s of d.stacked.series) if (typeof r[s.key] === "number") push({ card, item: String(r.label), measure: s.label, value: numW(w, r[s.key] as number) });
      continue;
    }
    if (w.viz === "scatter" && d.points) {
      const my = d.metricY ?? w.metric;
      for (const p of d.points) { push({ card, item: p.label, measure: `${mLW(w)} (x)`, value: numW(w, p.x), orders: String(p.z) }); push({ card, item: p.label, measure: `${mL(my)} (y)`, value: num(my, p.y), orders: String(p.z) }); }
      continue;
    }
    if (w.viz === "heatmap" && d.matrix) {
      const cols = d.cols ?? [], rowsLabel = d.rowsLabel ?? DAYS;
      d.matrix.forEach((row, ri) => row.forEach((v, ci) => { if (v) push({ card, item: String(rowsLabel[ri] ?? ri), measure: String(cols[ci] ?? ci), value: numW(w, v) }); }));
      continue;
    }
    for (const r of d.rows) push({ card, item: r.label, measure: mLW(w), value: numW(w, r.value), prev: r.prev != null ? numW(w, r.prev) : "", change: pct(r.value, r.prev), qty: String(r.qty), orders: String(r.orders) });
  }
  const columns: { key: keyof DashSheetRow; label: string }[] = [
    { key: "card", label: L(locale, "การ์ด", "Card", "卡片") }, { key: "item", label: L(locale, "รายการ", "Item", "项目") }, { key: "measure", label: L(locale, "ตัวชี้วัด", "Measure", "指标") },
    { key: "value", label: L(locale, "ค่า", "Value", "数值") }, { key: "prev", label: L(locale, "ช่วงก่อน", "Previous", "上期") }, { key: "change", label: "Δ%" },
    { key: "qty", label: L(locale, "ชิ้น", "Units", "件") }, { key: "orders", label: L(locale, "บิล", "Bills", "单") },
  ];
  return { title: view.name || "Dashboard", columns, rows };
}
