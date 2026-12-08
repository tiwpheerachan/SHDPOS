"use client";
// =====================================================================
// แผง "AI ช่วยทำ" ในชีตงาน (สิทธิ์ sheet.ai) — พิมพ์สิ่งที่ต้องการเป็นภาษาพูด ไม่ต้องเลือกโหมดก่อน
//   AI อ่านโครงสมุดงาน (ชีต หัวตาราง ชนิดคอลัมน์ ตัวเลือก ช่วงข้อมูล) แล้ววางแผนหลายขั้นด้วยเครื่องมือ
//   (ใส่ค่า/คนจากรายชื่อในระบบ · สูตรเติมทั้งคอลัมน์ · ชนิดคอลัมน์/ดรอปดาวน์ · จัดรูปแบบ/ตามเงื่อนไข · เรียง · ลบซ้ำ · กรอง · แทรก/ลบแถว · สรุป/กราฟ)
//   ผล = แผนอ่านง่าย + ขั้นตอน (ติ๊กเลือกได้) + ตัวอย่าง "เดิม → ใหม่" ทีละช่อง → ผู้ใช้กด "ใช้" เองเท่านั้น
//   ไม่ชัด/หาคนไม่เจอ → AI ถามกลับ · คอลัมน์ข้อมูลส่วนบุคคล (โทร/อีเมล/ลูกค้า/ที่อยู่) ถูกปิดบังก่อนส่ง เว้นติ๊กเอง
//   AI ไม่ส่งอะไรเข้าระบบ — ราคา/ต้นทุนยังต้องกด "นำไปใช้กับระบบ" ตามเดิม
// =====================================================================
import { useMemo, useState } from "react";
import { AlertTriangle, Check, CornerDownLeft, HelpCircle, Loader2, ShieldCheck, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { VoicePoweredOrb } from "@/components/ui/voice-powered-orb";
import { isAxis, type Op } from "@/lib/sheets/collab-ops";

type Step = { title: string; ops: Op[]; structural: boolean };
type Preview = { step: number; sheet: string; cell: string; before: string; after: string };
type Res = { kind: "agent"; provider: string; note?: string; summary: string; plan: string[]; message?: string; question?: string; steps: Step[]; preview: Preview[]; changed: number };
type Hist = { prompt: string; res: Res };

export type AiPanelProps = {
  sheetId: string;
  sheet: string;
  /** ช่วงที่เลือก เช่น "A1:D40" */
  range: string;
  activeCell: string;
  canEdit: boolean;
  hasTemplate?: boolean;
  /** การแก้ที่ยังไม่ถึงเซิร์ฟเวอร์ (AI อ่านข้อมูลจากเซิร์ฟเวอร์) */
  pending?: number;
  onApplyOps: (ops: Op[], action: string) => void;
  /** ไฮไลต์ช่องที่จะเปลี่ยน (null = เลิกไฮไลต์) */
  onPreview?: (cells: string[] | null) => void;
  onGoto?: (cell: string) => void;
  onClose: () => void;
};

export function AiPanel(p: AiPanelProps) {
  const { L, locale } = useI18n();
  const EXAMPLES = [
    L("ใส่ผู้รับผิดชอบทุกแถวในคอลัมน์ผู้เริ่มนับเป็น ชื่อ1, ชื่อ2", "Set the owner of every row in the ‘started by’ column to name1, name2", "把“开始盘点人”列每行设为 姓名1, 姓名2"),
    L("เพิ่มคอลัมน์ยอดรวม = จำนวน × ราคา ทุกแถว", "Add a total column = qty × price for every row", "添加合计列 = 数量 × 单价"),
    L("ทำแถวที่เลยกำหนดเป็นสีแดง", "Colour overdue rows red", "将逾期行标红"),
    L("ทำคอลัมน์สถานะเป็นดรอปดาวน์ รอ/กำลังทำ/เสร็จ", "Make the status column a dropdown: waiting/in progress/done", "把状态列做成下拉：待办/进行中/完成"),
    L("สรุปยอดรวมแยกตามสาขาเป็นชีตใหม่พร้อมกราฟ", "Summarise totals by branch into a new sheet with a chart", "按门店汇总到新表并附图表"),
    L("ตัดช่องว่างและทำ SKU เป็นตัวพิมพ์ใหญ่", "Trim and upper-case the SKUs", "SKU 去空格并转大写"),
    L("ตรวจหาค่าซ้ำและค่าผิดปกติ", "Find duplicates and outliers", "查找重复和异常值"),
    L("อธิบายสูตรในช่องนี้", "Explain this cell's formula", "解释此单元格公式"),
  ];
  const [prompt, setPrompt] = useState("");
  const [pii, setPii] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<Res | null>(null);
  const [on, setOn] = useState<boolean[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);

  const highlight = (r: Res | null, sel?: boolean[]) => p.onPreview?.(r ? r.preview.filter((x) => x.sheet === p.sheet && /^[A-Z]+\d+$/.test(x.cell) && (sel ?? on)[x.step] !== false).map((x) => x.cell) : null);
  const ask = async (text?: string) => {
    const q = (text ?? prompt).trim(); if (!q || busy) return;
    // คุยต่อ: แนบคำขอ/คำถามก่อนหน้า (ข้อความเท่านั้น) ให้ AI เข้าใจบริบท เช่นตอบคำถามที่ AI ถาม
    const last = hist.at(-1);
    const full = last && (last.res.question || !last.res.steps.length) ? `${last.prompt}\n(AI: ${last.res.question ?? last.res.message ?? last.res.summary})\nผู้ใช้: ${q}` : q;
    setBusy(true); setErr(""); setRes(null); highlight(null);
    try {
      const r = await fetch("/api/admin/sheets/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "agent", id: p.sheetId, sheet: p.sheet, range: p.range, target: p.activeCell, prompt: full, include_pii: pii, lang: locale }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error || String(r.status));
      const out = j as Res;
      const sel = out.steps.map(() => true);
      setRes(out); setOn(sel); setHist((h) => [...h.slice(-4), { prompt: q, res: out }]); setPrompt("");
      highlight(out, sel);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  /** ปิดขั้นแทรก/ลบแถว → ขั้นหลังจากนั้นปิดด้วย (พิกัดของขั้นถัดไปคิดบนผลของขั้นนั้น) */
  const toggle = (i: number) => {
    if (!res) return;
    const next = [...on]; next[i] = !next[i];
    if (!next[i] && res.steps[i].structural) for (let j = i + 1; j < next.length; j++) next[j] = false;
    if (next[i]) for (let j = 0; j < i; j++) if (res.steps[j].structural && !next[j]) next[i] = false;
    setOn(next); highlight(res, next);
  };
  const chosen = useMemo(() => (res ? res.steps.filter((_, i) => on[i]) : []), [res, on]);
  const accept = () => {
    if (!res || !chosen.length) return;
    p.onApplyOps(chosen.flatMap((s) => s.ops), (res.summary || chosen[0].title).slice(0, 50));
    highlight(null); setRes(null);
  };
  const reject = () => { highlight(null); setRes(null); };
  const cellsOf = (i: number) => res?.preview.filter((x) => x.step === i) ?? [];

  return (
    <aside data-guide="sheet-ai-panel" aria-label={L("AI ช่วยทำ", "AI assist", "AI 助手")} className="w-[min(400px,100vw-2rem)] shrink-0 flex flex-col rounded-xl border border-line bg-surface shadow-pop overflow-hidden">
      <header className="flex items-center gap-2 px-3 py-2 border-b border-line">
        <span className="h-7 w-7 shrink-0 rounded-full overflow-hidden"><VoicePoweredOrb active={busy} hue={260} className="h-full w-full" /></span>
        <b className="text-[13.5px]">{L("AI ช่วยทำ", "AI assist", "AI 助手")}</b>
        <span className="text-[11px] text-muted truncate">{p.sheet}!{p.range}</span>
        <button type="button" onClick={() => { highlight(null); p.onClose(); }} aria-label={L("ปิด", "Close", "关闭")} className="ml-auto h-7 w-7 grid place-items-center rounded-lg text-muted hover:bg-surface2"><X size={15} /></button>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3 text-[12.5px]">
        {hist.length ? (
          <ul className="flex flex-col gap-1.5 text-[11.5px]">
            {hist.slice(-3).map((h, i) => <li key={i} className="flex flex-col gap-0.5"><span className="self-end max-w-[85%] rounded-lg bg-brand/10 px-2 py-1">{h.prompt}</span>
              <span className="self-start max-w-[90%] rounded-lg bg-surface2 px-2 py-1 text-muted">{h.res.question ?? h.res.message ?? h.res.summary}</span></li>)}
          </ul>
        ) : null}
        <div className="relative">
          <textarea data-guide="sheet-ai-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3}
            placeholder={L("พิมพ์สิ่งที่อยากให้ทำ เช่น \"ใส่ผู้เริ่มนับทุกแถวเป็น …\" หรือถามเรื่องข้อมูล", "Describe what you want, e.g. \"set started-by for every row to …\" or ask about the data", "描述需求，如“把每行的开始人设为 …”，或询问数据")}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(); } }}
            className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 pr-10 text-[12.5px] resize-y" />
          <button data-guide="sheet-ai-run" type="button" onClick={() => void ask()} disabled={busy || !prompt.trim()} aria-label={L("ให้ AI ช่วย", "Ask AI", "让 AI 帮忙")}
            className="absolute right-2 bottom-2.5 h-7 w-7 rounded-lg bg-brand text-white grid place-items-center disabled:opacity-40">{busy ? <Loader2 size={14} className="animate-spin" /> : <CornerDownLeft size={14} />}</button>
        </div>
        {!res && !busy ? (
          <div data-guide="sheet-ai-tasks" className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => setPrompt(x)} className="h-auto min-h-7 px-2.5 py-1 rounded-full border border-line text-[11.5px] text-left hover:bg-surface2">{x}</button>)}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
          <label data-guide="sheet-ai-pii" className="inline-flex items-center gap-1.5" title={L("ปกติระบบปิดบังเบอร์โทร/อีเมล/ชื่อลูกค้า/ที่อยู่ก่อนส่งให้ AI", "Phones/emails/customer names/addresses are masked by default", "默认隐去电话/邮箱/客户姓名/地址")}>
            <input type="checkbox" checked={pii} onChange={(e) => setPii(e.target.checked)} />{L("ส่งข้อมูลส่วนบุคคลด้วย", "Include personal data", "包含个人信息")}</label>
          {!p.canEdit ? <span>{L("ดูอย่างเดียว — ถาม/อธิบายได้", "View only — questions only", "仅查看 — 可提问")}</span> : null}
        </div>
        {p.pending ? <p className="text-[11.5px] text-warn inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" />{L(`กำลังบันทึก ${p.pending} การแก้ — AI อ่านข้อมูลที่บันทึกแล้ว`, `Saving ${p.pending} edits — AI reads saved data`, `正在保存 ${p.pending} 项修改 — AI 读取已保存数据`)}</p> : null}
        {busy ? <p className="text-muted inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("AI กำลังอ่านชีตและวางแผน…", "AI is reading the sheet and planning…", "AI 正在读取表格并规划…")}</p> : null}
        {err ? <p role="alert" className="rounded-lg bg-danger/10 text-danger px-2.5 py-2 inline-flex gap-1.5"><AlertTriangle size={14} className="shrink-0 mt-0.5" />{err}</p> : null}

        {res ? (
          <div data-guide="sheet-ai-result" className="flex flex-col gap-2">
            <p className="text-[11px] text-muted inline-flex items-center gap-1.5 flex-wrap"><ShieldCheck size={12} className="text-ok" />
              {res.provider === "rules" ? L("คำนวณด้วยกฎในเครื่อง", "Built-in rules", "内置规则") : res.provider === "anthropic" ? "Claude" : "DeepSeek"}
              {res.note ? <> · {L("AI ไม่ตอบ ใช้กฎแทน", "AI unavailable, used rules", "AI 不可用，改用规则")}</> : null}</p>
            {res.question ? <div role="alert" className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 flex gap-2"><HelpCircle size={15} className="text-warn shrink-0 mt-0.5" /><span className="whitespace-pre-wrap">{res.question}</span></div> : null}
            {res.message ? <div className="rounded-lg bg-surface2 px-3 py-2 whitespace-pre-wrap leading-relaxed">{res.message}</div> : null}
            {res.steps.length ? (
              <>
                <p className="font-semibold">{res.summary}</p>
                <ol data-guide="sheet-ai-plan" className="flex flex-col gap-1.5">
                  {res.steps.map((s, i) => { const cs = cellsOf(i); return (
                    <li key={i} className={`rounded-lg border ${on[i] ? "border-brand/40" : "border-line opacity-60"}`}>
                      <label className="flex items-start gap-2 px-2.5 py-1.5 cursor-pointer">
                        <input type="checkbox" checked={!!on[i]} onChange={() => toggle(i)} className="mt-0.5" />
                        <span className="flex-1 min-w-0"><b>{i + 1}. {s.title}</b> <span className="text-muted">· {s.ops.filter((o) => o.t === "cell").length ? L(`${s.ops.filter((o) => o.t === "cell").length} ช่อง`, `${s.ops.filter((o) => o.t === "cell").length} cells`, `${s.ops.filter((o) => o.t === "cell").length} 格`) : s.ops.some(isAxis) ? L("โครงสร้าง", "structure", "结构") : L("ตั้งค่า", "settings", "设置")}</span></span>
                      </label>
                      {cs.length ? (
                        <div data-guide="sheet-ai-diff" className="border-t border-line max-h-48 overflow-y-auto">
                          <table className="w-full text-[11.5px]"><tbody>{cs.slice(0, 40).map((x, k) => (
                            <tr key={k} className="border-t border-line first:border-t-0 align-top">
                              <td className="px-2 py-1 font-mono w-14"><button type="button" onClick={() => /^[A-Z]+\d+$/.test(x.cell) && p.onGoto?.(x.cell)} className="hover:underline">{x.cell}</button></td>
                              <td className="px-2 py-1 text-muted line-through decoration-danger/50 break-all">{x.before || "—"}</td>
                              <td className="px-2 py-1 text-ok break-all">{x.after || "—"}</td>
                            </tr>))}</tbody></table>
                          {cs.length > 40 ? <p className="px-2 py-1 text-[11px] text-muted border-t border-line">{L(`และอีก ${cs.length - 40} ช่อง`, `and ${cs.length - 40} more`, `还有 ${cs.length - 40} 个`)}</p> : null}
                        </div>
                      ) : null}
                    </li>); })}
                </ol>
                <div className="flex gap-2">
                  <button data-guide="sheet-ai-accept" type="button" onClick={accept} disabled={!p.canEdit || !chosen.length} className="flex-1 h-9 rounded-lg bg-ok text-white font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"><Check size={14} />{chosen.length === res.steps.length ? L("ใช้ทั้งหมด", "Apply all", "全部应用") : L(`ใช้ ${chosen.length} ขั้นที่เลือก`, `Apply ${chosen.length} selected`, `应用所选 ${chosen.length} 步`)}</button>
                  <button type="button" onClick={reject} className="h-9 px-3 rounded-lg border border-line hover:bg-surface2">{L("ไม่ใช้", "Discard", "放弃")}</button>
                </div>
                <p className="text-[11px] text-muted">{L("กดใช้แล้วบันทึกในประวัติว่า \"AI ช่วย (โดย คุณ)\" — ย้อนได้จากประวัติไฟล์", "Applied edits are logged as \"AI assist (by you)\" and can be reverted from history", "应用后记录为「AI 助手（由您）」，可在历史中撤销")}</p>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
