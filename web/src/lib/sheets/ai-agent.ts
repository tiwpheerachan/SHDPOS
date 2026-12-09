// =====================================================================
// ชีตงาน — "AI ช่วยทำ" แบบเอเจนต์: สรุปสมุดงานให้ AI + เครื่องมือ (tools) ที่ทำงานบน "ฉบับร่าง" ในหน่วยความจำ
//   AI เรียกเครื่องมือทีละขั้น (อ่านช่วง · ค้นหา · หาคนในระบบ · ใส่ค่า/สูตร/ชนิดคอลัมน์/รูปแบบ/ตรวจข้อมูล/จัดรูปแบบตามเงื่อนไข
//   · เรียง · ลบซ้ำ · กรอง · แทรก/ลบแถว-คอลัมน์ · สร้างชีต/สรุป/กราฟ) → ทุกขั้นกลายเป็นคำสั่งแก้ (Op) ชุดเดียวกับการแก้พร้อมกัน
//   ไม่มีอะไรบันทึกที่นี่ — คืนแผน + คำสั่งรายขั้น + ตัวอย่าง เดิม → ใหม่ ให้ผู้ใช้กดรับ/ไม่รับ/รับบางขั้น
//   ค่าเคารพชนิดคอลัมน์เสมอ: บุคคล → ต้องมาจาก list_people · วันที่ → serial · ตัวเลือก → ต้องอยู่ในรายการ · ถูก/ผิด → TRUE/FALSE
// =====================================================================
import { Engine, FErr, formatValue, shiftFormula, type Val } from "./formula";
import { LIMITS, addr, cellFromInput, colIndex, colName, extent, parseRange, peopleText, rangeText, type Cell, type CellStyle, type CfRule, type ColKind, type Person, type Sheet, type TypeDef, type Validation, type Workbook } from "./model";
import { applyStyle, removeDuplicates, setNumFormat, setSheetProps, sortRange } from "./ops";
import { applyOps, diffToOps, isAxis, sheetIndex, type Guard, type Op } from "./collab-ops";
import { headerRowOf, parseTyped, typeAt } from "./typed";
import { dateIso, phoneTh, pivotOps, readGrid } from "./ai-tools";
import { parseDateText } from "./model";

export type AgentPerson = { id: string; k: string; n: string; a?: string; title?: string | null; branch?: string | null };
export type AgentEnv = { people: (q: string) => Promise<Omit<AgentPerson, "id">[]>; includePii: boolean; guard?: Guard | null; selection?: { sheet: string; range: string; active: string } };
export type AgentStep = { title: string; ops: Op[]; structural: boolean };
export type AgentPreview = { step: number; sheet: string; cell: string; before: string; after: string };
export type AgentResult = { summary: string; plan: string[]; message?: string; question?: string; steps: AgentStep[]; preview: AgentPreview[]; changed: number; tools: string[] };

const PII_HEAD = /(โทร|เบอร์|phone|mobile|tel\b|อีเมล|e-?mail|ลูกค้า|customer|ผู้ซื้อ|buyer|ที่อยู่|address|บัตรประชาชน|เลขบัตร|id ?card|national ?id|line ?id|ไลน์)/i;
const PHONE = /^(\+?66|0)\s?[689]\d([\s-]?\d){7}$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KIND_TH: Record<string, string> = { person: "บุคคล", date: "วันที่", time: "เวลา", datetime: "วันเวลา", check: "ติ๊กถูก/ผิด", select: "ตัวเลือกเดียว", multi: "หลายตัวเลือก", number: "ตัวเลข", money: "เงิน", percent: "ร้อยละ", url: "ลิงก์", rating: "ดาว", progress: "ความคืบหน้า", email: "อีเมล", phone: "โทร" };
const txt = (v: Val | undefined) => (v == null ? "" : v instanceof FErr ? v.code : formatValue(v));
const cellTxt = (c: Cell | null | undefined) => (!c ? "" : c.f ? `=${c.f}` : c.ppl?.length ? c.ppl.map((p) => `@${p.n}`).join(", ") : c.v == null ? "" : String(c.v));

/** ช่วงข้อมูลของตาราง: แถวหัว (0-based) + แถวข้อมูลสุดท้าย */
export function tableOf(sh: Sheet): { head: number; last: number; cols: number } {
  const ex = extent(sh);
  let head = sh.autoFilter ? sh.autoFilter.r : sh.frozen ? sh.frozen - 1 : -1;
  if (head < 0) {
    // แถวแรกที่มีข้อความเกินครึ่งของคอลัมน์ที่ใช้ = หัวตาราง
    for (let r = 0; r < Math.min(ex.rows, 10); r++) {
      let s = 0, n = 0; for (let c = 0; c < ex.cols; c++) { const x = sh.cells[addr(r, c)]; if (x && x.v != null && x.v !== "") { n++; if (typeof x.v === "string" && !x.f) s++; } }
      if (n && s / Math.max(1, n) > 0.6 && n >= Math.min(2, ex.cols)) { head = r; break; }
    }
  }
  return { head: Math.max(-1, head), last: Math.max(head, ex.rows - 1), cols: ex.cols };
}

export class SheetAgent {
  draft: Workbook;
  steps: AgentStep[] = [];
  tools: string[] = [];
  private people = new Map<string, AgentPerson>();
  private pid = 0;
  done: { summary: string; plan: string[]; message?: string; question?: string } | null = null;
  constructor(public base: Workbook, private env: AgentEnv) { this.draft = base; }

  // ── บริบทสมุดงาน (ส่งให้ AI ครั้งเดียวต่อคำขอ) ──────────────────────
  context(): string {
    const eng = new Engine(this.draft);
    const out: string[] = [];
    const sel = this.env.selection;
    if (sel) out.push(`SELECTION: sheet "${sel.sheet}" range ${sel.range} active cell ${sel.active}`);
    this.draft.sheets.slice(0, 12).forEach((sh, si) => {
      const t = tableOf(sh), ex = extent(sh);
      out.push(`\nSHEET "${sh.name}"${sh.hidden ? " (hidden)" : ""} used A1:${colName(Math.max(0, ex.cols - 1))}${Math.max(1, ex.rows)} · header row ${t.head >= 0 ? t.head + 1 : "none"} · data rows ${t.head + 2}-${t.last + 1} (${Math.max(0, t.last - t.head)} rows)`);
      const cols = Math.min(ex.cols, 40);
      for (let c = 0; c < cols; c++) {
        const head = t.head >= 0 ? txt(eng.value(si, t.head, c)) : "";
        const d = typeAt(sh, t.head + 1, c) ?? (sh.colTypes?.[c] === "person" ? { t: "person" as ColKind } : typeof sh.colTypes?.[c] === "object" ? (sh.colTypes![c] as TypeDef) : undefined);
        const pii = !this.env.includePii && d?.t !== "person" && this.isPii(sh, si, c, head, eng, t);
        const samples: string[] = [];
        let filled = 0, formulas = 0;
        for (let r = t.head + 1; r <= t.last; r++) { const x = sh.cells[addr(r, c)]; if (x && (x.v != null && x.v !== "" || x.f)) { filled++; if (x.f) formulas++; if (samples.length < 3) samples.push(pii ? "***" : x.f ? `=${x.f}` : x.ppl?.length ? x.ppl.map((p) => `@${p.n}`).join(", ") : txt(eng.value(si, r, c)).slice(0, 40)); } }
        const val = (sh.validations ?? []).find((v) => { const g = parseRange(v.ref); return g && c >= g.c1 && c <= g.c2; });
        const kind = d ? `${KIND_TH[d.t] ?? d.t}(${d.t})${d.opts?.length ? ` options=[${d.opts.slice(0, 20).map((o) => o.v).join("|")}]` : ""}` : this.inferKind(sh, si, c, eng, t);
        out.push(`  ${colName(c)} "${head}" type=${kind}${val ? ` validation=${val.type}${val.list ? `[${val.list.slice(0, 120)}]` : ""}` : ""} filled=${filled}${formulas ? ` formulas=${formulas}` : ""}${pii ? " PII(masked)" : ""} data=${colName(c)}${t.head + 2}:${colName(c)}${t.last + 1}${samples.length ? ` e.g. ${samples.map((s) => JSON.stringify(s)).join(", ")}` : ""}`);
      }
      if (ex.cols > cols) out.push(`  … ${ex.cols - cols} more columns`);
      if (sh.merges?.length) out.push(`  merges: ${sh.merges.slice(0, 10).join(", ")}`);
      if (sh.cf?.length) out.push(`  conditional formats: ${sh.cf.length}`);
      if (sh.charts?.length) out.push(`  charts: ${sh.charts.length}`);
      if (sh.protect) out.push("  PROTECTED sheet (only unlocked cells editable)");
    });
    if (this.draft.sheets.length > 12) out.push(`… ${this.draft.sheets.length - 12} more sheets`);
    if (this.draft.names?.length) out.push(`\nNAMED RANGES: ${this.draft.names.slice(0, 30).map((n) => `${n.name}=${n.ref}`).join(", ")}`);
    return out.join("\n");
  }
  private isPii(sh: Sheet, si: number, c: number, head: string, eng: Engine, t: { head: number; last: number }) {
    if (PII_HEAD.test(head)) return true;
    const vals: string[] = []; for (let r = t.head + 1; r <= t.last && vals.length < 60; r++) { const v = txt(eng.value(si, r, c)).trim(); if (v) vals.push(v); }
    return vals.length > 0 && vals.filter((v) => PHONE.test(v.replace(/[()]/g, "")) || EMAIL.test(v)).length / vals.length > 0.5;
  }
  private inferKind(sh: Sheet, si: number, c: number, eng: Engine, t: { head: number; last: number }): string {
    let n = 0, s = 0, b = 0, dte = 0, tot = 0;
    for (let r = t.head + 1; r <= Math.min(t.last, t.head + 200); r++) { const x = sh.cells[addr(r, c)]; if (!x) continue; const v = eng.value(si, r, c); if (v == null || v === "") continue; tot++; if (typeof v === "number") { if (x.fmt === "date" || x.fmt === "datetime" || /[dmy]{2}/i.test(x.nf ?? "")) dte++; else n++; } else if (typeof v === "boolean") b++; else s++; }
    if (!tot) return "empty";
    return dte / tot > 0.6 ? "date(values)" : n / tot > 0.6 ? "number(values)" : b / tot > 0.6 ? "boolean(values)" : s / tot > 0.6 ? "text" : "mixed";
  }

  // ── ตัวช่วย ────────────────────────────────────────────────
  private sheet(name: unknown): { si: number; sh: Sheet } {
    const n = String(name ?? this.env.selection?.sheet ?? this.draft.sheets[0]?.name ?? "");
    const si = sheetIndex(this.draft, n);
    if (si < 0) throw Error(`sheet "${n}" not found. Sheets: ${this.draft.sheets.map((s) => s.name).join(", ")}`);
    return { si, sh: this.draft.sheets[si] };
  }
  /** "G2:G40" · "G" / "G:G" (= แถวข้อมูลของคอลัมน์) · "G2" · "A:D" · ชื่อหัวคอลัมน์ */
  range(sh: Sheet, ref: unknown): { r1: number; c1: number; r2: number; c2: number } {
    let s = String(ref ?? "").trim().replace(/\$/g, "");
    if (s.includes("!")) s = s.split("!").pop()!;
    const t = tableOf(sh);
    const dataRows = (c1: number, c2: number) => ({ r1: t.head + 1, c1, r2: Math.max(t.head + 1, t.last), c2 });
    const up = s.toUpperCase();
    let m = /^([A-Z]{1,3})(?::([A-Z]{1,3}))?$/.exec(up);
    if (m) return dataRows(colIndex(m[1]), colIndex(m[2] ?? m[1]));
    m = /^([A-Z]{1,3})(\d+):([A-Z]{1,3})$/.exec(up); // "G2:G" = ถึงแถวสุดท้าย
    if (m) return { r1: Number(m[2]) - 1, c1: colIndex(m[1]), r2: Math.max(Number(m[2]) - 1, t.last), c2: colIndex(m[3]) };
    const g = parseRange(up.includes(":") ? up : `${up}:${up}`);
    if (g) return g;
    // ชื่อหัวคอลัมน์
    const eng = new Engine(this.draft); const si = this.draft.sheets.indexOf(sh);
    for (let c = 0; c < t.cols; c++) if (t.head >= 0 && txt(eng.value(si, t.head, c)).trim().toLowerCase() === s.toLowerCase()) return dataRows(c, c);
    throw Error(`bad range "${s}" — use A1 notation like G2:G40, a column letter like G (= its data rows), or an exact header name`);
  }
  private cap(g: { r1: number; c1: number; r2: number; c2: number }) {
    if ((g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 50_000) throw Error("range too large (max 50,000 cells per call)");
  }
  /** บันทึกขั้น: ตรวจแม่แบบทุกคำสั่ง → ใช้กับฉบับร่าง */
  private commit(title: string, ops: Op[]): string {
    if (!ops.length) return "no change (values already as requested)";
    if (this.env.guard) for (const o of ops) { const why = this.env.guard(o, this.draft); if (why) throw Error(`blocked by template rules: ${why}`); }
    this.draft = applyOps(this.draft, ops);
    this.steps.push({ title: title.slice(0, 200), ops, structural: ops.some(isAxis) });
    const cells = ops.filter((o) => o.t === "cell").length;
    return `ok — step ${this.steps.length}: ${cells ? `${cells} cell(s) changed` : `${ops.length} change(s)`}`;
  }
  private viaDiff(title: string, next: Workbook) { return this.commit(title, diffToOps(this.draft, next)); }
  private typed(sh: Sheet, r: number, c: number, raw: unknown, old: Cell | undefined): { cell: Cell | null } | { err: string } {
    const d = typeAt(sh, r, c);
    if (raw === null || raw === "") return { cell: old?.st ? { v: null, st: old.st } : null };
    if (typeof raw === "boolean") return { cell: { ...(old?.st ? { st: old.st } : {}), v: raw } };
    if (d?.t === "person") return { err: `column ${colName(c)} is a PERSON column — call list_people and pass people ids to set_values.people` };
    const s = typeof raw === "number" && !d ? null : String(raw);
    if (s == null) return { cell: { ...(old?.st ? { st: old.st } : {}), ...(old?.nf ? { nf: old.nf } : {}), ...(old?.fmt ? { fmt: old.fmt } : {}), v: raw as number } };
    if (d) { const p = parseTyped(d, /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : s, old); return "err" in p ? { err: `"${s}" is not valid for ${d.t} column ${colName(c)}${d.opts?.length ? ` (options: ${d.opts.map((o) => o.v).join("|")})` : ""}` } : p; }
    const cell = cellFromInput(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : s, old?.fmt);
    if (cell && old?.st) cell.st = old.st;
    return { cell };
  }

  // ── เครื่องมือ ───────────────────────────────────────────────
  async run(name: string, input: Record<string, unknown>): Promise<string> {
    this.tools.push(name);
    switch (name) {
      case "get_range": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range);
        const eng = new Engine(this.draft); const t = tableOf(sh);
        const r2 = Math.min(g.r2, g.r1 + 199), c2 = Math.min(g.c2, g.c1 + 25);
        const pii = new Set<number>(); if (!this.env.includePii) for (let c = g.c1; c <= c2; c++) { const d = typeAt(sh, t.head + 1, c); if (d?.t !== "person" && this.isPii(sh, si, c, t.head >= 0 ? txt(eng.value(si, t.head, c)) : "", eng, t)) pii.add(c); }
        const lines = [`${sh.name}!${rangeText({ r1: g.r1, c1: g.c1, r2, c2 })}` + (r2 < g.r2 || c2 < g.c2 ? ` (truncated from ${rangeText(g)})` : "")];
        for (let r = g.r1; r <= r2; r++) { const row: string[] = []; for (let c = g.c1; c <= c2; c++) { const x = sh.cells[addr(r, c)]; const v = x?.ppl?.length ? x.ppl.map((p) => `@${p.n}`).join(", ") : txt(eng.value(si, r, c)); row.push(pii.has(c) && v && r > t.head ? "***" : (x?.f ? `${v} {=${x.f}}` : v).slice(0, 80)); } lines.push(`${r + 1}: ${row.join(" | ")}`); }
        return lines.join("\n");
      }
      case "find": {
        const q = String(input.text ?? "").toLowerCase(); if (!q) throw Error("text required");
        const hits: string[] = [];
        this.draft.sheets.forEach((sh, si) => { if (input.sheet && sh.name !== input.sheet) return; const eng = new Engine(this.draft); for (const [k, c] of Object.entries(sh.cells)) { const v = c.ppl?.length ? peopleText(c.ppl) : txt(eng.value(si, Number(/\d+/.exec(k)![0]) - 1, colIndex(/^[A-Z]+/.exec(k)![0]))); if (v.toLowerCase().includes(q) || c.f?.toLowerCase().includes(q)) { hits.push(`${sh.name}!${k}: ${v.slice(0, 60)}`); if (hits.length >= 60) return; } } });
        return hits.length ? hits.join("\n") : "no match";
      }
      case "list_people": {
        const q = String(input.query ?? "").trim(); if (q.length < 2) throw Error("query needs ≥ 2 characters");
        const res = await this.env.people(q);
        if (!res.length) return `no person matches "${q}" — ask the user (submit.question) instead of guessing`;
        return res.slice(0, 10).map((p) => { const ex = [...this.people.values()].find((x) => x.k === p.k); const id = ex?.id ?? `p${++this.pid}`; if (!ex) this.people.set(id, { ...p, id }); return `${id}: ${p.n}${p.title ? ` — ${p.title}` : ""}${p.branch ? ` (${p.branch})` : ""}`; }).join("\n");
      }
      case "set_values": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range); this.cap(g);
        const onlyEmpty = input.only_empty === true;
        const ops: Op[] = []; const errs: string[] = [];
        let ppl: Person[] | null = null;
        if (Array.isArray(input.people)) {
          ppl = (input.people as unknown[]).map((id) => this.people.get(String(id))).filter((p): p is AgentPerson => !!p).map((p) => ({ k: p.k, n: p.n, ...(p.a ? { a: p.a } : {}) }));
          if (!ppl.length) throw Error("people ids unknown — call list_people first and use its ids (p1, p2…)");
        }
        const vals = Array.isArray(input.values) ? (input.values as unknown[]).map((r) => (Array.isArray(r) ? r : [r])) : null;
        for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) {
          const a = addr(r, c), old = sh.cells[a];
          if (onlyEmpty && old && (old.v != null && old.v !== "" || old.f)) continue;
          let cell: Cell | null;
          if (ppl) cell = { v: peopleText(ppl), ppl, ...(old?.st ? { st: old.st } : {}) };
          else {
            const raw = vals ? vals[r - g.r1]?.[c - g.c1] : input.value;
            if (raw === undefined) continue;
            const res = this.typed(sh, r, c, raw, old);
            if ("err" in res) { if (errs.length < 5) errs.push(`${a}: ${res.err}`); continue; }
            cell = res.cell;
          }
          ops.push({ t: "cell", s: sh.name, a, v: cell, b: old ?? null });
        }
        void si;
        if (errs.length && !ops.length) throw Error(errs.join("; "));
        return this.commit(String(input.title ?? "ใส่ค่า"), ops) + (errs.length ? ` · skipped: ${errs.join("; ")}` : "");
      }
      case "set_formula": {
        const { sh } = this.sheet(input.sheet); const g = this.range(sh, input.range); this.cap(g);
        const f0 = String(input.formula ?? "").replace(/^=/, "").trim(); if (!f0) throw Error("formula required");
        if (f0.length > LIMITS.formula) throw Error("formula too long");
        // สูตรอ้างช่องตัวเอง = วนซ้ำ (เช่น A2 = UPPER(TRIM(A2))) → ใช้ transform_text แก้ค่าในที่ หรือใส่สูตรในคอลัมน์ใหม่
        const self = addr(g.r1, g.c1);
        if (new RegExp(`(^|[^A-Z$0-9!])\\$?${self.replace(/\d+$/, "")}\\$?${g.r1 + 1}(?![0-9])`).test(f0.toUpperCase())) throw Error(`circular: the formula for ${self} refers to ${self} itself. To clean/convert values in place use transform_text; otherwise put the formula in a new column`);
        const ops: Op[] = [];
        for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const a = addr(r, c), old = sh.cells[a]; const f = shiftFormula(f0, r - g.r1, c - g.c1); ops.push({ t: "cell", s: sh.name, a, v: { v: null, f, ...(old?.st ? { st: old.st } : {}), ...(old?.nf ? { nf: old.nf } : {}), ...(old?.fmt ? { fmt: old.fmt } : {}) }, b: old ?? null }); }
        return this.commit(String(input.title ?? `สูตร =${f0}`), ops);
      }
      case "transform_text": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range); this.cap(g);
        const steps = (Array.isArray(input.steps) ? input.steps : [input.steps]).map(String).filter(Boolean);
        const OK = ["trim", "upper", "lower", "title", "remove_spaces", "phone_th", "to_date", "to_number", "sku"];
        const badS = steps.filter((x) => !OK.includes(x)); if (badS.length || !steps.length) throw Error(`steps must be from ${OK.join(", ")}`);
        const eng = new Engine(this.draft); const ops: Op[] = []; const fail: string[] = [];
        for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) {
          const a = addr(r, c), old = sh.cells[a]; if (!old || old.f || old.ppl?.length) continue;
          let v: Val = eng.value(si, r, c); if (v == null || v === "" || v instanceof FErr) continue;
          let cell: Cell = { ...old };
          for (const st of steps) {
            const sv: string = typeof v === "string" ? v : String(v);
            if (st === "trim") v = sv.replace(/\s+/g, " ").trim();
            else if (st === "upper") v = sv.toUpperCase();
            else if (st === "lower") v = sv.toLowerCase();
            else if (st === "title") v = sv.toLowerCase().replace(/(^|\s)\S/g, (x: string) => x.toUpperCase());
            else if (st === "remove_spaces") v = sv.replace(/\s+/g, "");
            else if (st === "sku") v = sv.replace(/\s+/g, "").toUpperCase();
            else if (st === "phone_th") v = phoneTh(sv) ?? sv;
            else if (st === "to_number") { const n = Number(sv.replace(/[,\s฿]|บาท/g, "")); if (Number.isFinite(n) && sv.trim()) v = n; else if (fail.length < 5) fail.push(a); }
            else if (st === "to_date") { if (typeof v === "number") { cell = { ...cell, fmt: "date", nf: cell.nf ?? "dd/mm/yyyy" }; continue; } const iso = dateIso(sv) ?? null; const ser = iso ? parseDateText(iso) : parseDateText(sv); if (ser != null) { v = ser; cell = { ...cell, fmt: "date", nf: cell.nf ?? "dd/mm/yyyy" }; } else if (fail.length < 5) fail.push(a); }
          }
          if (v === old.v && cell.fmt === old.fmt) continue;
          ops.push({ t: "cell", s: sh.name, a, v: { ...cell, v: v as Cell["v"] }, b: old });
        }
        return this.commit(String(input.title ?? `จัดข้อความ (${steps.join(", ")})`), ops) + (fail.length ? ` · could not convert ${fail.join(", ")}` : "");
      }
      case "set_column_type": {
        const { si, sh } = this.sheet(input.sheet);
        const c = colIndex(String(input.column ?? "").toUpperCase().replace(/[^A-Z]/g, "") || "A");
        const t = String(input.type) as ColKind;
        if (!Object.keys(KIND_TH).includes(t)) throw Error(`type must be one of ${Object.keys(KIND_TH).join(", ")}`);
        const cur = sh.colTypes?.[c]; const prevOpts = typeof cur === "object" ? cur.opts ?? [] : [];
        const add = Array.isArray(input.options) ? (input.options as unknown[]).map((x) => String(x).trim()).filter(Boolean) : [];
        const opts = [...prevOpts, ...add.filter((x) => !prevOpts.some((o) => o.v.toLowerCase() === x.toLowerCase())).map((v) => ({ v }))];
        const def: TypeDef = { t, ...(t === "select" || t === "multi" ? { opts } : {}) };
        let next = setSheetProps(this.draft, si, { colTypes: { ...(sh.colTypes ?? {}), [c]: def } });
        // เปลี่ยนชนิดแล้วแปลงค่าข้อความเดิมให้เป็นชนิดนั้น (วันที่/ตัวเลข/ติ๊ก…) แบบ Lark — แปลงไม่ได้ปล่อยไว้และรายงาน
        let conv = 0; const bad: string[] = [];
        if (["date", "datetime", "time", "number", "money", "percent", "check", "rating"].includes(t)) {
          const tb = tableOf(sh); const s2 = next.sheets[si]; const cells = { ...s2.cells };
          for (let r = tb.head + 1; r <= tb.last; r++) { const a = addr(r, c), old = cells[a]; if (!old || old.f || typeof old.v !== "string" || !old.v.trim()) continue; const res = parseTyped(def, old.v, old); if ("err" in res) { if (bad.length < 5) bad.push(a); continue; } if (res.cell) { cells[a] = res.cell; conv++; } }
          next = { ...next, sheets: next.sheets.map((x, i) => (i === si ? { ...x, cells } : x)) };
        }
        return this.viaDiff(String(input.title ?? `ตั้งคอลัมน์ ${colName(c)} เป็น${KIND_TH[t]}`), next) + (conv ? ` · converted ${conv} existing value(s)` : "") + (bad.length ? ` · could not convert ${bad.join(", ")}` : "");
      }
      case "set_style": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range); this.cap(g);
        const st = (input.style && typeof input.style === "object" ? input.style : {}) as Record<string, unknown>;
        const patch: CellStyle = {};
        for (const k of ["b", "i", "u", "s", "wrap"] as const) if (typeof st[k] === "boolean") patch[k] = st[k] as boolean;
        for (const k of ["bg", "fc"] as const) if (typeof st[k] === "string" && /^#[0-9a-f]{6}$/i.test(st[k] as string)) patch[k] = (st[k] as string).toLowerCase();
        if (typeof st.ha === "string" && ["left", "center", "right"].includes(st.ha)) patch.ha = st.ha as CellStyle["ha"];
        let next = Object.keys(patch).length ? applyStyle(this.draft, si, [g], (s) => ({ ...s, ...patch })) : this.draft;
        if (typeof input.number_format === "string" && input.number_format) next = setNumFormat(next, si, [g], input.number_format, undefined);
        void sh;
        return this.viaDiff(String(input.title ?? "จัดรูปแบบ"), next);
      }
      case "add_validation": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range);
        const items = Array.isArray(input.list) ? (input.list as unknown[]).map(String).filter(Boolean) : [];
        if (!items.length) throw Error("list required");
        const v: Validation = { ref: rangeText(g), type: "list", list: items.join(",") };
        return this.viaDiff(String(input.title ?? "ดรอปดาวน์"), setSheetProps(this.draft, si, { validations: [...(sh.validations ?? []).filter((x) => x.ref !== v.ref), v] }));
      }
      case "add_conditional_format": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range);
        const rule = (input.rule && typeof input.rule === "object" ? input.rule : {}) as Record<string, unknown>;
        const style = (rule.style && typeof rule.style === "object" ? rule.style : { bg: "#ffc7ce", fc: "#9c0006" }) as CfRule["style"];
        const type = String(rule.type ?? "cell") as CfRule["type"];
        const cf: CfRule = { id: `ai${Date.now().toString(36)}${this.steps.length}`, ref: rangeText(g), type, ...(rule.op ? { op: rule.op as CfRule["op"] } : {}), ...(rule.a != null ? { a: String(rule.a) } : {}), ...(rule.b != null ? { b: String(rule.b) } : {}),
          ...(rule.text != null ? { text: String(rule.text), textOp: (rule.textOp as CfRule["textOp"]) ?? "contains" } : {}), ...(rule.f ? { f: String(rule.f).replace(/^=/, "") } : {}), ...(rule.n ? { n: Number(rule.n) } : {}), style };
        return this.viaDiff(String(input.title ?? "จัดรูปแบบตามเงื่อนไข"), setSheetProps(this.draft, si, { cf: [cf, ...(sh.cf ?? [])] }));
      }
      case "sort": {
        const { si, sh } = this.sheet(input.sheet); const t = tableOf(sh);
        const g = input.range ? this.range(sh, input.range) : { r1: t.head + 1, c1: 0, r2: t.last, c2: Math.max(0, t.cols - 1) };
        const keys = (Array.isArray(input.keys) ? input.keys : []).map((k) => { const o = k as Record<string, unknown>; return { c: colIndex(String(o.column ?? "A").toUpperCase()), dir: (o.dir === "desc" ? -1 : 1) as 1 | -1 }; });
        if (!keys.length) throw Error("keys required [{column, dir}]");
        return this.viaDiff(String(input.title ?? "เรียงข้อมูล"), sortRange(this.draft, si, g, keys));
      }
      case "remove_duplicates": {
        const { si, sh } = this.sheet(input.sheet); const t = tableOf(sh);
        const g = input.range ? this.range(sh, input.range) : { r1: t.head + 1, c1: 0, r2: t.last, c2: Math.max(0, t.cols - 1) };
        const cols = (Array.isArray(input.columns) ? input.columns : []).map((x) => colIndex(String(x).toUpperCase()));
        const res = removeDuplicates(this.draft, si, g, cols.length ? cols : Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => g.c1 + i), false);
        return this.viaDiff(String(input.title ?? `ลบแถวซ้ำ ${res.removed} แถว`), res.wb) + ` · removed ${res.removed} duplicate row(s)`;
      }
      case "set_filter": {
        const { si, sh } = this.sheet(input.sheet); const t = tableOf(sh);
        const c = colIndex(String(input.column ?? "A").toUpperCase());
        const values = Array.isArray(input.values) ? (input.values as unknown[]).map(String) : null;
        return this.viaDiff(String(input.title ?? "ตัวกรอง"), setSheetProps(this.draft, si, { autoFilter: sh.autoFilter ?? { r: Math.max(0, t.head), c1: 0, c2: Math.max(0, t.cols - 1) }, filters: values ? { ...(sh.filters ?? {}), [c]: { values } } : sh.filters }));
      }
      case "insert_rows": case "delete_rows": case "insert_columns": case "delete_columns": {
        const { sh } = this.sheet(input.sheet);
        const rows = name.endsWith("rows");
        const at = rows ? Number(input.at_row) - 1 : colIndex(String(input.at_column ?? "A").toUpperCase());
        const n = Math.max(1, Math.min(500, Number(input.count) || 1));
        if (!Number.isInteger(at) || at < 0) throw Error(rows ? "at_row (1-based) required" : "at_column letter required");
        return this.commit(String(input.title ?? name), [{ t: rows ? "rows" : "cols", s: sh.name, at, n: name.startsWith("insert") ? n : -n }]);
      }
      case "create_sheet": {
        const nm = String(input.name ?? "Sheet").slice(0, 31);
        const values = Array.isArray(input.values) ? (input.values as unknown[]).slice(0, 5000) : [];
        const cells: Record<string, Cell> = {};
        values.forEach((row, r) => (Array.isArray(row) ? row : [row]).slice(0, 50).forEach((v, c) => { if (v == null || v === "") return; const cell = typeof v === "number" || typeof v === "boolean" ? { v } : cellFromInput(String(v)); if (cell) cells[addr(r, c)] = r === 0 && input.header !== false ? { ...cell, st: { b: true } } : cell; }));
        return this.commit(String(input.title ?? `สร้างชีต ${nm}`), [{ t: "sheet_add", name: nm, sheet: { name: nm, cells, frozen: input.header !== false ? 1 : 0, rows: Math.max(50, values.length + 10), cols: 26 } }]);
      }
      case "pivot": {
        const { sh } = this.sheet(input.sheet); const t = tableOf(sh);
        const head = t.head >= 0 ? t.head : 0;
        const ref = `A${head + 1}:${colName(Math.max(0, t.cols - 1))}${t.last + 1}`;
        const grid = readGrid(this.draft, sh.name, ref, true);
        if (!grid) throw Error("no table");
        const gc = colIndex(String(input.group_by ?? "A").toUpperCase()), vc = input.value_column ? colIndex(String(input.value_column).toUpperCase()) : -1;
        const agg = ["sum", "count", "avg", "min", "max"].includes(String(input.agg)) ? (input.agg as "sum") : vc >= 0 ? "sum" : "count";
        const r = pivotOps(this.draft, grid, { group: gc, ...(vc >= 0 ? { value: vc } : {}), agg, ...(input.new_sheet ? { title: String(input.new_sheet) } : {}) });
        if (r.kind !== "ops") throw Error("pivot failed");
        return this.commit(String(input.title ?? `สรุป ${r.summary}`), r.ops);
      }
      case "create_chart": {
        const { si, sh } = this.sheet(input.sheet); const g = this.range(sh, input.range);
        const type = ["bar", "line", "pie"].includes(String(input.type)) ? (input.type as "bar") : "bar";
        const ch = { id: `ai${Date.now().toString(36)}`, ref: rangeText(g), type, ...(input.chart_title ? { title: String(input.chart_title).slice(0, 120) } : {}), r: g.r1, c: g.c2 + 2, w: 480, h: 280 };
        return this.viaDiff(String(input.title ?? "สร้างกราฟ"), setSheetProps(this.draft, si, { charts: [...(sh.charts ?? []), ch] }));
      }
      case "submit": {
        const plan = Array.isArray(input.plan) ? (input.plan as unknown[]).map(String).slice(0, 20) : [];
        this.done = { summary: String(input.summary ?? "").slice(0, 600), plan, ...(input.message ? { message: String(input.message).slice(0, 4000) } : {}), ...(input.question ? { question: String(input.question).slice(0, 600) } : {}) };
        return "submitted";
      }
    }
    throw Error(`unknown tool ${name}`);
  }

  /** ผลรวม: แผน + ขั้น + ตัวอย่าง เดิม → ใหม่ */
  result(): AgentResult {
    const preview: AgentPreview[] = [];
    let changed = 0;
    let wb = this.base;
    this.steps.forEach((s, i) => {
      const before = wb; wb = applyOps(wb, s.ops);
      for (const o of s.ops) {
        if (o.t === "cell") { changed++; if (preview.length < 400) { const si = sheetIndex(before, o.s); preview.push({ step: i, sheet: o.s, cell: o.a, before: cellTxt(si >= 0 ? before.sheets[si].cells[o.a] : null), after: cellTxt(o.v) }); } }
        else if (preview.length < 400) preview.push({ step: i, sheet: "s" in o ? (o as { s: string }).s : (o as { name?: string }).name ?? "", cell: o.t, before: "", after: describeOp(o) });
      }
    });
    const d = this.done ?? { summary: "", plan: [] };
    return { summary: d.summary || (this.steps.length ? this.steps.map((s) => s.title).join(" · ") : ""), plan: d.plan.length ? d.plan : this.steps.map((s) => s.title), ...(d.message ? { message: d.message } : {}), ...(d.question ? { question: d.question } : {}), steps: this.steps, preview, changed, tools: this.tools };
  }
}
export function describeOp(o: Op): string {
  switch (o.t) {
    case "rows": return o.n > 0 ? `แทรก ${o.n} แถวที่แถว ${o.at + 1}` : `ลบ ${-o.n} แถวตั้งแต่แถว ${o.at + 1}`;
    case "cols": return o.n > 0 ? `แทรก ${o.n} คอลัมน์ที่ ${colName(o.at)}` : `ลบ ${-o.n} คอลัมน์ตั้งแต่ ${colName(o.at)}`;
    case "sheet_add": return `ชีตใหม่ "${o.name}"`;
    case "sheet_del": return `ลบชีต "${o.name}"`;
    case "sheet_rename": return `เปลี่ยนชื่อชีต "${o.from}" → "${o.to}"`;
    case "sheet_move": return `ย้ายชีต "${o.name}"`;
    case "props": return `ตั้งค่า ${o.k}`;
    case "wb": return `ตั้งค่าไฟล์ ${o.k}`;
    default: return "";
  }
}

// ── นิยามเครื่องมือ (JSON Schema เดียวใช้ได้ทั้ง Claude และ DeepSeek) ─────────
const S = { type: "string" } as const;
const sheetP = { sheet: { type: "string", description: "sheet name (default: the selected sheet)" } };
const titleP = { title: { type: "string", description: "short Thai label for this step shown to the user" } };
export const AGENT_TOOLS: { name: string; description: string; input_schema: Record<string, unknown> }[] = [
  { name: "get_range", description: "Read cell values (and formulas) of a range. Use before acting on data you have not seen. Max 200 rows × 26 cols per call.", input_schema: { type: "object", properties: { ...sheetP, range: { type: "string", description: "A1 range e.g. A1:F40, or a column letter (= its data rows)" } }, required: ["range"] } },
  { name: "find", description: "Find cells whose value or formula contains text.", input_schema: { type: "object", properties: { ...sheetP, text: S }, required: ["text"] } },
  { name: "list_people", description: "Search people (staff) in the company directory by name/nickname/email. Returns ids (p1, p2…) to use in set_values.people. Required for PERSON columns — never type names as text into a person column.", input_schema: { type: "object", properties: { query: { type: "string", description: "part of a name, e.g. 'Mhom' or 'Usadej'" } }, required: ["query"] } },
  { name: "set_values", description: "Write values into every cell of a range. Use `value` to fill the whole range with one value, `values` (2D rows×cols) for different values, or `people` (ids from list_people) for PERSON columns (each cell gets all listed people). Values are converted to the column type automatically (dates: give YYYY-MM-DD; select: must be an existing option; check: true/false). Use only_empty=true to fill blanks only.", input_schema: { type: "object", properties: { ...sheetP, range: { type: "string", description: "e.g. G2:G41, or a column letter G for all its data rows" }, value: { description: "single value for all cells" }, values: { type: "array", items: { type: "array", items: {} } }, people: { type: "array", items: S }, only_empty: { type: "boolean" }, ...titleP }, required: ["range"] } },
  { name: "set_formula", description: "Put an Excel formula into the first cell of the range and fill it relatively across the whole range (like dragging the fill handle). Write the formula for the FIRST cell (e.g. range D2:D41, formula =B2*C2). Supports SUM, SUMIF(S), COUNTIF(S), AVERAGEIF, IF, IFS, AND, OR, VLOOKUP, XLOOKUP, INDEX/MATCH, TEXT, DATE, TODAY, DATEDIF, LEFT/RIGHT/MID, FIND, SEARCH, SUBSTITUTE, TRIM, UPPER, CONCAT, TEXTJOIN, ROUND, IFERROR, UNIQUE, FILTER, SORT and cross-sheet refs 'Sheet Name'!A1.", input_schema: { type: "object", properties: { ...sheetP, range: S, formula: S, ...titleP }, required: ["range", "formula"] } },
  { name: "transform_text", description: "Clean/convert existing values IN PLACE (no formula): steps in order from trim, upper, lower, title, remove_spaces, sku (remove spaces + upper), phone_th (0xx-xxx-xxxx), to_date (text like 5/12/2569 or 2026-12-05 → real date), to_number ('1,200 บาท' → 1200). Use this instead of a self-referencing formula.", input_schema: { type: "object", properties: { ...sheetP, range: S, steps: { type: "array", items: S }, ...titleP }, required: ["range", "steps"] } },
  { name: "set_column_type", description: "Set a column's type (Lark-style): person, date, time, datetime, check, select, multi, number, money, percent, url, rating, progress, email, phone. For select/multi pass options (they are added to existing ones) — this makes a dropdown.", input_schema: { type: "object", properties: { ...sheetP, column: { type: "string", description: "column letter" }, type: S, options: { type: "array", items: S }, ...titleP }, required: ["column", "type"] } },
  { name: "set_style", description: "Format cells: style {b,i,u,s,wrap: boolean; bg, fc: '#rrggbb'; ha: left|center|right} and/or number_format (Excel code e.g. '#,##0.00', '0%', 'dd/mm/yyyy').", input_schema: { type: "object", properties: { ...sheetP, range: S, style: { type: "object" }, number_format: S, ...titleP }, required: ["range"] } },
  { name: "add_validation", description: "Add a dropdown list validation to a range (prefer set_column_type select for whole columns).", input_schema: { type: "object", properties: { ...sheetP, range: S, list: { type: "array", items: S }, ...titleP }, required: ["range", "list"] } },
  { name: "add_conditional_format", description: "Highlight cells automatically. rule: {type:'cell', op: gt|lt|gte|lte|eq|neq|between, a, b} | {type:'text', text, textOp: contains|begins|ends} | {type:'formula', f:'=$E2<TODAY()'} (formula relative to the first cell of range; use $ to lock the column to colour whole rows) | {type:'dup'} | {type:'blank'} ; style {bg, fc, b}. Red = {bg:'#ffc7ce', fc:'#9c0006'}, green = {bg:'#c6efce', fc:'#006100'}, yellow = {bg:'#ffeb9c', fc:'#9c5700'}.", input_schema: { type: "object", properties: { ...sheetP, range: S, rule: { type: "object" }, ...titleP }, required: ["range", "rule"] } },
  { name: "sort", description: "Sort the data rows (header excluded) by one or more columns. Default range = the whole table.", input_schema: { type: "object", properties: { ...sheetP, range: S, keys: { type: "array", items: { type: "object", properties: { column: S, dir: { type: "string", enum: ["asc", "desc"] } } } }, ...titleP }, required: ["keys"] } },
  { name: "remove_duplicates", description: "Remove duplicate data rows (compare the given columns; default all). Default range = the whole table without header.", input_schema: { type: "object", properties: { ...sheetP, range: S, columns: { type: "array", items: S }, ...titleP } } },
  { name: "set_filter", description: "Turn on the filter and optionally show only rows whose column value is one of values.", input_schema: { type: "object", properties: { ...sheetP, column: S, values: { type: "array", items: S }, ...titleP }, required: ["column"] } },
  { name: "insert_rows", description: "Insert blank rows above at_row (1-based).", input_schema: { type: "object", properties: { ...sheetP, at_row: { type: "number" }, count: { type: "number" }, ...titleP }, required: ["at_row"] } },
  { name: "delete_rows", description: "Delete rows starting at at_row (1-based).", input_schema: { type: "object", properties: { ...sheetP, at_row: { type: "number" }, count: { type: "number" }, ...titleP }, required: ["at_row"] } },
  { name: "insert_columns", description: "Insert blank columns before at_column (letter).", input_schema: { type: "object", properties: { ...sheetP, at_column: S, count: { type: "number" }, ...titleP }, required: ["at_column"] } },
  { name: "delete_columns", description: "Delete columns starting at at_column (letter).", input_schema: { type: "object", properties: { ...sheetP, at_column: S, count: { type: "number" }, ...titleP }, required: ["at_column"] } },
  { name: "create_sheet", description: "Create a new sheet with values (2D, first row = header).", input_schema: { type: "object", properties: { name: S, values: { type: "array", items: { type: "array", items: {} } }, header: { type: "boolean" }, ...titleP }, required: ["name"] } },
  { name: "pivot", description: "Summarise the table into a new sheet grouped by a column (sum/count/avg/min/max of value_column) with a chart.", input_schema: { type: "object", properties: { ...sheetP, group_by: { type: "string", description: "column letter" }, value_column: { type: "string", description: "column letter (omit for count)" }, agg: { type: "string", enum: ["sum", "count", "avg", "min", "max"] }, new_sheet: S, ...titleP }, required: ["group_by"] } },
  { name: "create_chart", description: "Add a chart (bar|line|pie) for a range whose first column = labels, next columns = numbers (include header row).", input_schema: { type: "object", properties: { ...sheetP, range: S, type: { type: "string", enum: ["bar", "line", "pie"] }, chart_title: S, ...titleP }, required: ["range"] } },
  { name: "submit", description: "FINISH. Call exactly once at the end. summary = one Thai sentence of what will change; plan = short Thai bullet steps; message = answer/explanation for questions (when nothing to change); question = ask the user when the request is ambiguous or a person/value is not found (make no changes then).", input_schema: { type: "object", properties: { summary: S, plan: { type: "array", items: S }, message: S, question: S }, required: ["summary"] } },
];

export const AGENT_SYSTEM = `คุณคือ "AI ช่วยทำ" ผู้เชี่ยวชาญ Excel/Google Sheets ที่ทำงานในชีตของแอปค้าปลีก (ภาษาไทยเป็นหลัก)
ทำงานด้วยเครื่องมือเท่านั้น: การเปลี่ยนแปลงทั้งหมดเป็น "ฉบับร่าง" ให้ผู้ใช้ดูตัวอย่างและกดรับเอง — คุณไม่ได้บันทึกอะไรจริง
กฎ:
1. อ่าน WORKBOOK CONTEXT ก่อน: ชื่อชีต แถวหัวตาราง ช่วงข้อมูลของแต่ละคอลัมน์ (data=…) ชนิดคอลัมน์ ตัวเลือก
2. ขอบเขต: "ทุกแถว/ทั้งคอลัมน์/ทุกรายการ" = ช่วงข้อมูลทั้งหมดของคอลัมน์นั้น (ใช้ data=… หรือส่งแค่ตัวอักษรคอลัมน์) ไม่ใช่แค่ช่องที่เลือก · ถ้าไม่ระบุ ใช้ SELECTION · "แถวที่…" = หาเงื่อนไขแล้วใช้สูตร/จัดรูปแบบตามเงื่อนไข หรือ get_range แล้วระบุช่องที่ตรง
3. ชนิดคอลัมน์: คอลัมน์บุคคล (person) ต้องใช้ list_people หา id แล้วส่ง set_values.people — ห้ามพิมพ์ชื่อเป็นข้อความหรือเป็นสูตร · ถ้าผู้ใช้พิมพ์ชื่อหลายคนคั่นด้วย "," ให้หาแต่ละคน (ค้นด้วยส่วนชื่อก่อนวงเล็บ) · ไม่พบ/พบหลายคนที่ไม่แน่ใจ → submit.question ถามผู้ใช้ (ไม่แก้อะไร)
   วันที่ส่งเป็น YYYY-MM-DD · ตัวเลือก (select) ต้องเป็นค่าที่มี ถ้าผู้ใช้ขอค่าใหม่ให้ set_column_type เพิ่ม options ก่อน · ถูก/ผิด ส่ง true/false
4. คอลัมน์ที่คำนวณได้ ให้ใช้สูตรแล้วเติมทั้งคอลัมน์ (set_formula ช่วงทั้งคอลัมน์ เขียนสูตรของแถวแรก) แทนการคำนวณค่าเอง · อ้างชีตอื่นแบบ 'ชื่อชีต'!A:B
5. แก้/แปลงค่าเดิมในที่ (ตัดช่องว่าง ตัวพิมพ์ SKU เบอร์โทร ข้อความ→วันที่/ตัวเลข) = transform_text — ห้ามเขียนสูตรที่อ้างช่องตัวเอง · ตั้งชนิดคอลัมน์ (set_column_type) จะแปลงค่าข้อความเดิมให้อัตโนมัติ
6. "ทำเป็นสีแดง/ไฮไลต์แถวที่…" = add_conditional_format (type formula ล็อกคอลัมน์ด้วย $ เพื่อทาทั้งแถว) · "ดรอปดาวน์/ให้เลือก" = set_column_type select + options · "สรุป/ไพวอต" = pivot · "กราฟ" = create_chart หรือ pivot
7. ห้ามแต่งข้อมูลที่ไม่มี · ค่า *** คือข้อมูลส่วนบุคคลที่ถูกปิดบัง ห้ามเดา · ใช้เครื่องมือให้น้อยที่สุดที่ทำงานได้ครบ
8. คำถาม/ขออธิบาย (ไม่ต้องแก้) → อ่านข้อมูลที่จำเป็นแล้ว submit.message ตอบให้ชัด เป็นภาษาของผู้ใช้
9. จบด้วย submit เสมอ: summary 1 ประโยค + plan เป็นขั้นสั้น ๆ`;
