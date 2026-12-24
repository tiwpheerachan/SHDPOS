"use client";
// ใบผลลัพธ์ A4 ของแบบฟอร์มทั่วไป — เอกสารพื้นขาวเสมอ ไม่ตามธีมมืด
import { useL } from "@/lib/i18n/provider";
import { packRows, type FormResult, type ResultRow } from "@/lib/form-result";
import { A4Frame } from "./a4-frame";

export const A4_W = 794, A4_H = 1123;
const INK = "#17171c", SOFT = "#66666f", LINE = "#e3e3e8", RED = "#c92a2a", GREEN = "#1f7a45";
export const resultFile = (r: Pick<FormResult, "form" | "branch" | "day">) => [r.form, r.branch, r.day].filter(Boolean).join("-").replace(/[\\/:*?"<>|\s]+/g, "-").slice(0, 120);

export function ResultSheet({ r, sample }: { r: FormResult; sample?: boolean }) {
  const L = useL(), s = r.score, check = { pass: L("ผ่าน", "Pass", "合格"), fail: L("ไม่ผ่าน", "Fail", "不合格"), na: L("ไม่เกี่ยว", "N/A", "不适用") };
  const day = new Date(`${r.day}T00:00:00Z`).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const meta: [string, string][] = [[L("สาขา", "Branch", "门店"), r.branch ?? ""], [L("แบรนด์", "Brand", "品牌"), r.brand ?? ""], [L("วันที่", "Date", "日期"), day], [L("กรอกโดย", "Filled in by", "填写人"), r.by ?? ""], [L("ตรวจโดย", "Reviewed by", "审核人"), r.reviewed_by ?? ""]];
  const text = (x: ResultRow) => (x.check ? check[x.check] : x.value ?? (x.photos ? "" : "–"));
  const pics = (x: ResultRow) => (x.photos ? <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>{x.photos.map((p, k) => (p
            // eslint-disable-next-line @next/next/no-img-element
            ? <img key={k} src={p} alt={`${x.label} ${k + 1}`} crossOrigin={p.startsWith("blob:") ? undefined : "anonymous"} style={{ width: 160, height: 160, objectFit: "cover", borderRadius: 6 }} />
            : <span key={k} style={{ width: 160, height: 160, borderRadius: 6, background: "#f1f1f4", color: SOFT, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{L("รูปถ่าย", "Photo", "照片")}</span>))}</div> : null);
  return (
    <div style={{ width: A4_W, minHeight: A4_H, boxSizing: "border-box", padding: "52px 56px", background: "#fff", color: INK, fontFamily: "'Noto Sans Thai', Tahoma, sans-serif", fontSize: 14, lineHeight: 1.55 }}>
      {sample ? <p style={{ fontSize: 12, color: SOFT, marginBottom: 10 }}>{L("ตัวอย่าง ข้อมูลสมมติ", "Sample with made-up data", "示例，数据为虚构")}</p> : null}
      <div style={{ display: "flex", gap: 32, alignItems: "flex-start", paddingBottom: 22, borderBottom: `2px solid ${INK}` }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere" }}>{r.form}</h1>
          <dl style={{ display: "flex", flexWrap: "wrap", gap: "10px 30px", marginTop: 14 }}>{meta.filter((m) => m[1]).map(([k, v]) => <div key={k}><dt style={{ fontSize: 12, color: SOFT }}>{k}</dt><dd style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{v}</dd></div>)}</dl>
        </div>
        {s ? <div style={{ textAlign: "right", flexShrink: 0 }}><p style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>{s.pct}%</p>
          <p style={{ fontWeight: 600, color: s.passed === false ? RED : GREEN }}>{s.passed === null ? "" : s.passed ? check.pass : check.fail}</p>
          <p style={{ fontSize: 12, color: SOFT }}>{L(`${s.score}/${s.max} คะแนน เกณฑ์ ${s.pass_pct}%`, `${s.score}/${s.max} points, pass at ${s.pass_pct}%`, `${s.score}/${s.max} 分，合格线 ${s.pass_pct}%`)}</p></div> : null}
      </div>
      {r.style === "sheet" ? <Boxes rows={r.rows} text={text} pics={pics} /> : r.rows.map((x, i) => x.k === "section"
        ? <h2 key={i} style={{ fontSize: 16, fontWeight: 700, padding: "24px 0 8px", breakInside: "avoid", breakAfter: "avoid" }}>{x.label}</h2>
        : <div key={i} data-row style={{ padding: "11px 0", borderBottom: `1px solid ${LINE}`, breakInside: "avoid" }}>
          <div style={{ display: "flex", gap: 24 }}>
            <p style={{ width: "46%", flexShrink: 0, color: SOFT, overflowWrap: "anywhere" }}>{x.label || "…"}</p>
            <p style={{ flex: 1, minWidth: 0, fontWeight: 600, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: x.bad || x.check === "fail" ? RED : INK }}>{text(x)}</p>
          </div>
          {x.note ? <p style={{ marginTop: 4, marginLeft: "calc(46% + 24px)", fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.note}</p> : null}
          {pics(x)}
        </div>)}
      {r.at ? <p style={{ marginTop: 24, fontSize: 12, color: SOFT }}>{L("ส่งเมื่อ", "Sent", "提交于")} {new Date(r.at).toLocaleString(L("th-TH", "en-GB", "zh-CN"), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}</p> : null}
    </div>
  );
}
/** แบบตารางช่อง: ช่องกว้างตามที่ออกแบบ ชื่อข้ออยู่บนคำตอบ */
function Boxes({ rows, text, pics }: { rows: ResultRow[]; text: (x: ResultRow) => string; pics: (x: ResultRow) => React.ReactNode }) {
  const p = packRows(rows.map((x) => (x.k === "section" ? 6 : x.w ?? 6))), lines: { x: ResultRow; w: number }[][] = []; rows.forEach((x, i) => (lines[p[i].row] ??= []).push({ x, w: p[i].w }));
  return <div style={{ marginTop: 22, borderTop: `1px solid ${INK}`, borderLeft: `1px solid ${INK}` }}>{lines.map((l, i) => <div key={i} data-row style={{ display: "flex", breakInside: "avoid" }}>{l.map(({ x, w }, k) => (
    <div key={k} style={{ width: `${(w / 6) * 100}%`, boxSizing: "border-box", minWidth: 0, borderRight: `1px solid ${INK}`, borderBottom: `1px solid ${INK}`, padding: x.k === "section" ? "6px 10px" : "7px 10px 9px", background: x.k === "section" ? "#ececf1" : "#fff" }}>
      {x.k === "section" ? <p style={{ fontWeight: 700 }}>{x.label}</p> : <><p style={{ fontSize: 12, color: SOFT, overflowWrap: "anywhere" }}>{x.label || "…"}</p><p style={{ fontWeight: 600, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: x.bad || x.check === "fail" ? RED : INK }}>{text(x)}</p>{x.note ? <p style={{ fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.note}</p> : null}{pics(x)}</>}
    </div>))}</div>)}</div>;
}
export const ResultCard = ({ r, actions, min }: { r: FormResult; actions?: React.ReactNode; min?: number }) => <A4Frame width={A4_W} file={resultFile(r)} actions={actions} min={min}><ResultSheet r={r} /></A4Frame>;
