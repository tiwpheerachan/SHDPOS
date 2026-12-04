"use client";
// =====================================================================
// ข้อสังเกตเชิงธุรกิจอัตโนมัติ (คำนวณจากยอดขายรายบิลจริงทันที — ไม่ต้องรอ AI)
//   ยอดเปลี่ยน = จำนวนบิล × บิลเฉลี่ย · สาขา/แบรนด์ที่ดึงยอดขึ้น-ลงมากสุด (สัดส่วนของการเปลี่ยนทั้งหมด)
//   ส่วนลด % เปลี่ยนกี่จุด · ยอดกระจุกตัวใน 3 สาขาแรก · วันในสัปดาห์ที่ดี/แย่ · POS vs Lark
//   กดข้อไหน = กรองทั้งแดชบอร์ด หรือให้ AI เจาะต่อ
// =====================================================================
import { useMemo } from "react";
import { TrendingUp, TrendingDown, Store, Tag, Percent, PieChart, CalendarDays, Sparkles, ArrowRight } from "lucide-react";
import type { Dataset, Filter } from "@/lib/ai/studio/types";
import { filterMatch } from "./dash-filter-bar";
import { label as wdLabel } from "./widget-view";

type L3 = (th: string, en: string, zh: string) => string;
type Item = { icon: typeof TrendingUp; tone: "good" | "warn" | "info"; title: string; body: string; filter?: Filter; ask?: string };
const fmt = (n: number) => `฿${Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : Math.round(n).toLocaleString("th-TH")}`;
const pct = (a: number, b: number) => (b ? ((a - b) / Math.abs(b)) * 100 : null);
const sgn = (n: number | null) => (n === null ? "—" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`);

export function BizInsights({ ds, globals, L, onFilter, onAsk }: { ds: Dataset | undefined; globals: Filter[]; L: L3; onFilter: (f: Filter) => void; onAsk: (q: string) => void }) {
  const items = useMemo<Item[]>(() => {
    if (!ds?.range || !ds.prevRange) return [];
    const eqF = globals.filter((g) => (g.op === "eq" || g.op === "in") && !g.bucket && ds.fields.some((f) => f.key === g.field));
    const ok = (r: Record<string, unknown>) => r.is_sale === true && eqF.every((g) => filterMatch(g, r[g.field]));
    const inR = (d: string, R: { from: string; to: string }) => d >= R.from && d <= R.to;
    type Agg = { net: number; bills: Set<string>; disc: number; gross: number };
    const mk = (): Agg => ({ net: 0, bills: new Set(), disc: 0, gross: 0 });
    const cur = mk(), prev = mk();
    const by = { branch: new Map<string, [number, number]>(), brand: new Map<string, [number, number]>(), source: new Map<string, [number, number]>() };
    const wd = new Map<string, [number, Set<string>]>();
    for (const r of ds.rows as Record<string, unknown>[]) {
      if (!ok(r)) continue;
      const d = String(r.date ?? ""); const isC = inR(d, ds.range), isP = inR(d, ds.prevRange);
      if (!isC && !isP) continue;
      const a = isC ? cur : prev, net = Number(r.net ?? 0);
      a.net += net; a.bills.add(String(r.bill)); a.disc += Number(r.discount ?? 0); a.gross += Number(r.gross ?? 0);
      for (const k of ["branch", "brand", "source"] as const) { const key = String(r[k] ?? "—"); const v = by[k].get(key) ?? [0, 0]; v[isC ? 0 : 1] += net; by[k].set(key, v); }
      if (isC) { const w = String(r.weekday ?? ""); const v = wd.get(w) ?? [0, new Set<string>()]; v[0] += net; v[1].add(d); wd.set(w, v); }
    }
    if (!cur.bills.size) return [];
    const out: Item[] = [];
    // 1) ตัวขับยอด
    const aovC = cur.net / cur.bills.size, aovP = prev.bills.size ? prev.net / prev.bills.size : 0;
    const dNet = pct(cur.net, prev.net), dB = pct(cur.bills.size, prev.bills.size), dA = pct(aovC, aovP);
    if (dNet !== null) {
      const driver = Math.abs(dB ?? 0) >= Math.abs(dA ?? 0) ? L("จำนวนบิล", "bill count", "单数") : L("บิลเฉลี่ย", "average bill", "客单价");
      out.push({ icon: dNet >= 0 ? TrendingUp : TrendingDown, tone: dNet >= 0 ? "good" : "warn",
        title: L(`ยอดขาย ${sgn(dNet)} เทียบช่วงก่อน`, `Sales ${sgn(dNet)} vs previous`, `销售 ${sgn(dNet)}`),
        body: L(`จำนวนบิล ${sgn(dB)} × บิลเฉลี่ย ${sgn(dA)} (${fmt(aovC)}) — ตัวขับหลักคือ${driver}`, `Bills ${sgn(dB)} × avg bill ${sgn(dA)} — main driver: ${driver}`, `单数 ${sgn(dB)} × 客单价 ${sgn(dA)} — 主要驱动：${driver}`),
        ask: L(`ยอดขาย${dNet >= 0 ? "เพิ่ม" : "ลด"} ${sgn(dNet)} เพราะอะไร แยกตัวขับตามสาขา แบรนด์ และสินค้า`, `Why did sales change ${sgn(dNet)}? Decompose by branch, brand, product`, `销售变化 ${sgn(dNet)} 的原因？按门店、品牌、商品拆解`) });
    }
    // 2) ผู้ดึงยอดขึ้น/ลง
    const total = cur.net - prev.net;
    for (const [k, label, icon] of [["branch", L("สาขา", "Branch", "门店"), Store], ["brand", L("แบรนด์", "Brand", "品牌"), Tag]] as const) {
      const moves = [...by[k].entries()].map(([name, [c, p]]) => ({ name, c, p, d: c - p })).filter((x) => x.name !== "—");
      if (moves.length < 2) continue;
      const up = [...moves].sort((a, b) => b.d - a.d)[0], dn = [...moves].sort((a, b) => a.d - b.d)[0];
      if (up.d > 0) out.push({ icon: TrendingUp, tone: "good", title: L(`${label}ที่ดึงยอดขึ้นมากสุด: ${up.name}`, `Top gaining ${label}: ${up.name}`, `增长最多的${label}：${up.name}`),
        body: L(`+${fmt(up.d)} (${sgn(pct(up.c, up.p))})${total > 0 ? (up.d > total ? ` — มากกว่ายอดเพิ่มสุทธิทั้งหมด (${fmt(total)}) เพราะมี${label}อื่นที่ลดลง` : ` = ${Math.round((up.d / total) * 100)}% ของยอดที่เพิ่มทั้งหมด`) : total < 0 ? " — ช่วยพยุงยอดรวมที่ลดลง" : ""}`, `+${fmt(up.d)} (${sgn(pct(up.c, up.p))})${total > 0 ? (up.d > total ? ` — more than the total net gain (${fmt(total)}) because other ${label.toLowerCase()}s declined` : ` = ${Math.round((up.d / total) * 100)}% of the total gain`) : total < 0 ? " — cushioned the overall decline" : ""}`, `+${fmt(up.d)}（${sgn(pct(up.c, up.p))}）${total > 0 ? (up.d > total ? ` — 超过全部净增长（${fmt(total)}），因为其他${label}下滑` : ` = 占全部增长的 ${Math.round((up.d / total) * 100)}%`) : total < 0 ? " — 缓解了整体下滑" : ""}`), filter: { field: k, op: "eq", value: up.name } });
      if (dn.d < 0) out.push({ icon: TrendingDown, tone: "warn", title: L(`${label}ที่ยอดหายมากสุด: ${dn.name}`, `Biggest drop ${label}: ${dn.name}`, `下滑最多的${label}：${dn.name}`),
        body: L(`−${fmt(-dn.d)} (${sgn(pct(dn.c, dn.p))}) — ควรดูสาเหตุ`, `−${fmt(-dn.d)} (${sgn(pct(dn.c, dn.p))})`, `−${fmt(-dn.d)}（${sgn(pct(dn.c, dn.p))}）— 需查原因`), filter: { field: k, op: "eq", value: dn.name },
        ask: L(`ทำไม${label} ${dn.name} ยอดลด ${sgn(pct(dn.c, dn.p))} เทียบช่วงก่อน`, `Why did ${dn.name} drop?`, `为什么 ${dn.name} 下滑？`) });
      void icon;
    }
    // 3) ส่วนลด
    const drC = cur.gross ? (cur.disc / cur.gross) * 100 : 0, drP = prev.gross ? (prev.disc / prev.gross) * 100 : 0;
    if (cur.gross && prev.gross && Math.abs(drC - drP) >= 0.3) out.push({ icon: Percent, tone: drC > drP ? "warn" : "good",
      title: L(`ส่วนลด ${drC.toFixed(1)}% (${drC > drP ? "+" : "−"}${Math.abs(drC - drP).toFixed(1)} จุด)`, `Discount ${drC.toFixed(1)}% (${(drC - drP).toFixed(1)} pt)`, `折扣 ${drC.toFixed(1)}%（${(drC - drP).toFixed(1)} 个百分点）`),
      body: L(`ให้ส่วนลด ${fmt(cur.disc)} ${drC > drP ? "— ลดหนักขึ้น ตรวจว่าแลกยอดได้คุ้มไหม" : "— ลดน้อยลง กำไรต่อบิลน่าจะดีขึ้น"}`, `Discount ${fmt(cur.disc)}`, `折扣 ${fmt(cur.disc)}`),
      ask: L("ส่วนลดเปลี่ยนเพราะสาขา/พนักงาน/สินค้าไหน และคุ้มไหม", "Where did discount change and was it worth it?", "折扣变化来自哪些门店/员工/商品？值得吗？") });
    // 4) กระจุกตัว
    const br = [...by.branch.entries()].map(([n, [c]]) => ({ n, c })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c);
    if (br.length >= 5) { const top3 = br.slice(0, 3).reduce((s, x) => s + x.c, 0) / cur.net * 100;
      out.push({ icon: PieChart, tone: top3 >= 50 ? "warn" : "info", title: L(`3 สาขาแรกทำยอด ${top3.toFixed(0)}%`, `Top 3 branches = ${top3.toFixed(0)}%`, `前 3 家门店占 ${top3.toFixed(0)}%`),
        body: L(`${br.slice(0, 3).map((x) => x.n).join(", ")}${top3 >= 50 ? " — ยอดพึ่งพาไม่กี่สาขา" : ""}`, `${br.slice(0, 3).map((x) => x.n).join(", ")}${top3 >= 50 ? " — sales rely on a few branches" : ""}`, `${br.slice(0, 3).map((x) => x.n).join("、")}${top3 >= 50 ? " — 销售依赖少数门店" : ""}`) }); }
    // 5) วันในสัปดาห์ (เฉลี่ยต่อวัน)
    const wds = [...wd.entries()].map(([w, [n, days]]) => ({ w, avg: n / Math.max(1, days.size) })).filter((x) => x.w);
    if (wds.length >= 5) { const s = [...wds].sort((a, b) => b.avg - a.avg); const best = s[0], worst = s[s.length - 1];
      out.push({ icon: CalendarDays, tone: "info", title: L(`ขายดีสุดวัน${best.w.replace(/^\d-/, "")} · เบาสุดวัน${worst.w.replace(/^\d-/, "")}`, `Best day ${wdLabel(best.w)} · slowest ${wdLabel(worst.w)}`, `最旺：${wdLabel(best.w)} · 最淡：${wdLabel(worst.w)}`),
        body: L(`เฉลี่ย ${fmt(best.avg)}/วัน vs ${fmt(worst.avg)}/วัน (ต่างกัน ${worst.avg ? (best.avg / worst.avg).toFixed(1) : "—"} เท่า) — ใช้วางคน/โปรวันเบา`, `${fmt(best.avg)} vs ${fmt(worst.avg)} per day`, `日均 ${fmt(best.avg)} vs ${fmt(worst.avg)}`),
        ask: L("ควรจัดโปรหรือวางพนักงานอย่างไรในวันที่ขายเบา", "How to staff/promote slow days?", "淡日如何安排人手/促销？") }); }
    // 6) POS vs Lark
    const pos = by.source.get("POS"), lark = by.source.get("Lark");
    if (pos && lark && pos[0] + lark[0] > 0) out.push({ icon: Sparkles, tone: "info", title: L(`ยอดผ่านระบบใหม่ (POS) ${((pos[0] / (pos[0] + lark[0])) * 100).toFixed(1)}%`, `POS share ${((pos[0] / (pos[0] + lark[0])) * 100).toFixed(1)}%`, `经由 POS 的销售占 ${((pos[0] / (pos[0] + lark[0])) * 100).toFixed(1)}%`),
      body: L(`POS ${fmt(pos[0])} · ระบบเดิม Lark ${fmt(lark[0])}`, `POS ${fmt(pos[0])} · Lark ${fmt(lark[0])}`, `POS ${fmt(pos[0])} · 旧系统 Lark ${fmt(lark[0])}`), filter: { field: "source", op: "eq", value: "POS" } });
    return out.slice(0, 8);
  }, [ds, globals, L]);

  if (!items.length) return null;
  return (
    <section data-guide="ai-biz" className="rounded-[22px] border border-line bg-surface p-4">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={15} className="text-brand" />
        <p className="text-[13.5px] font-semibold">{L("วิเคราะห์เชิงธุรกิจ (อัตโนมัติจากตัวเลขจริง)", "Business analysis (auto, from real numbers)", "业务分析")}</p>
        <span className="ml-auto text-[11px] text-muted">{L("กดข้อไหน = กรองทั้งแดชบอร์ด / ให้ AI เจาะต่อ", "Click to filter or ask AI", "点击筛选或追问")}</span>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2">
        {items.map((it, i) => { const I = it.icon; return (
          <div key={i} style={{ animationDelay: `${i * 50}ms` }} className={`page-enter group rounded-2xl border p-3 ${it.tone === "good" ? "border-ok/30 bg-ok/[0.04]" : it.tone === "warn" ? "border-warn/35 bg-warn/[0.05]" : "border-line bg-surface2/40"}`}>
            <p className="text-[12.5px] font-semibold flex items-start gap-1.5"><I size={14} className={`mt-0.5 shrink-0 ${it.tone === "good" ? "text-ok" : it.tone === "warn" ? "text-warn" : "text-brand"}`} />{it.title}</p>
            <p className="text-[11.5px] text-muted mt-1 leading-relaxed">{it.body}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {it.filter ? <button onClick={() => onFilter(it.filter!)} className="h-6 px-2 rounded-md text-[10.5px] border border-line bg-surface hover:border-ink/40">{L("กรองดู", "Filter", "筛选")}</button> : null}
              {it.ask ? <button onClick={() => onAsk(it.ask!)} className="h-6 px-2 rounded-md text-[10.5px] text-brand bg-brand/[0.08] hover:bg-brand/15 inline-flex items-center gap-1">{L("ให้ AI เจาะต่อ", "Ask AI", "让 AI 分析")}<ArrowRight size={10} /></button> : null}
            </div>
          </div>); })}
      </div>
    </section>
  );
}
