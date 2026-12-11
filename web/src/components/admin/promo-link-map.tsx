"use client";
// =====================================================================
// แคมเปญ › มุมมอง "แผนผัง" — สินค้าไหนผูกกับอะไร (สินค้าหลัก → แคมเปญ → กลุ่มของแถม → ของแถม)
//   • ทุกโหนดสินค้ามีรูป (image_url → รูปตาม SKU → อักษรย่อ) ชื่อ SKU ราคา จำนวน และสต๊อกขายได้รวม/จำนวนสาขา
//   • กลุ่มของแถม: "เลือกได้ 1 ตัว" (ลำดับ 1 = ตัวหลัก · 2,3… = สำรอง) หรือ "แถมทุกตัว"
//   • ค้นสินค้า → ไฮไลต์ทุกแคมเปญที่สินค้านี้อยู่ (ทั้งเป็นสินค้าหลักและเป็นของแถม) · กดโหนด → แผงรายละเอียด/แก้ไขโปร
//   • ซูม/เลื่อน (ลาก, ล้อเลื่อน, Ctrl/⌘+ล้อ = ซูม) · พอดีจอ · ดาวน์โหลด PNG · จอเล็กแสดงเป็นรายการแทน
//   SVG ล้วน ไม่เพิ่มไลบรารี · ข้อมูลแคมเปญมาจาก /api/admin/campaigns (ตัดตามขอบเขตแบรนด์/สาขาของผู้ใช้แล้ว)
//   รูป/ราคา/สต๊อก: /api/admin/campaigns?link_info= (อ่านอย่างเดียว ≤200 ตัว · สิทธิ์ campaign.map)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Maximize, ZoomIn, ZoomOut, Download, Gift, Tag, X, Network, List, Pencil, PackageOpen, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Drawer } from "@/components/ui";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { formatTHB, formatInt } from "@/lib/money";
import type { SheetCampaign } from "@/components/admin/campaign-sheet";

type Ref = { product_id: string | null; sku: string; name: string | null; gift_qty?: number; gift_group?: string | null; gift_priority?: number; brand_id?: string | null; is_active?: boolean };
type Info = { price: number; image_url: string | null; qty: number; branches: number };
type St = "live" | "upcoming" | "ended" | "off";
type PNode = { kind: "prod"; key: string; pid: string; ref: Ref; x: number; y: number; role: "main" | "gift"; rank?: number; pick?: boolean; band: number };
type MoreNode = { kind: "more"; key: string; n: number; x: number; y: number; band: number };
type AnyNode = { kind: "any"; key: string; x: number; y: number; band: number; minSpend: number };
type GNode = { kind: "group"; key: string; x: number; y: number; band: number; label: string; pick: boolean; benefit?: boolean; count: number };
type CNode = { kind: "camp"; key: string; x: number; y: number; band: number; c: SheetCampaign; st: St };
type Node = PNode | MoreNode | AnyNode | GNode | CNode;
type Edge = { key: string; from: Node; to: Node; band: number; dashed?: boolean; label?: string; tone: "main" | "gift" | "backup" };
type Band = { i: number; c: SheetCampaign; y: number; h: number; pids: Set<string> };

const PW = 236, PH = 66, CW = 248, CH = 96, GW = 200, GH = 54, GAP = 12, BAND_GAP = 30;
const X0 = 0, X1 = PW + 70, X2 = X1 + CW + 64, X3 = X2 + GW + 64, TOTAL_W = X3 + PW;
const MAX_MAIN = 6;
const pidOf = (r: Ref) => r.product_id ?? `sku:${r.sku}`;
const trunc = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const initials = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? "").join("").toUpperCase() || "?";

export function PromoLinkMap({ items, brandName, onOpen, onByProduct }: {
  items: SheetCampaign[]; brandName: (id: string) => string; onOpen: (c: SheetCampaign) => void; onByProduct?: (q: string) => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [when, setWhen] = useState<"now" | "all">("now"), [giftOnly, setGiftOnly] = useState(true);
  const [campId, setCampId] = useState(""), [focusOnly, setFocusOnly] = useState(true), [hover, setHover] = useState<string | null>(null);
  const [mode, setMode] = useState<"map" | "list">("map");
  // จอเล็ก (มือถือ) เริ่มเป็นรายการ — ตั้งหลัง mount กัน hydration ไม่ตรง
  useEffect(() => { if (window.innerWidth < 768) setMode("list"); }, []);
  const [info, setInfo] = useState<Record<string, Info>>({});
  const [sel, setSel] = useState<Ref | null>(null);
  const [busy, setBusy] = useState(false);

  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const status = useCallback((c: SheetCampaign): St => !c.active ? "off" : c.ends_at && c.ends_at.slice(0, 10) < today ? "ended" : c.starts_at && c.starts_at.slice(0, 10) > today ? "upcoming" : "live", [today]);
  const stLabel = (s: St) => ({ live: L("กำลังใช้", "Live", "进行中"), upcoming: L("ตั้งเวลาไว้", "Scheduled", "已排期"), ended: L("หมดอายุ", "Ended", "已结束"), off: L("ปิดอยู่", "Off", "已停用") }[s]);
  const stColor: Record<St, string> = { live: "var(--pm-ok)", upcoming: "var(--pm-brand)", ended: "var(--pm-muted)", off: "var(--pm-danger)" };
  const dfmt = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "");
  const period = (c: SheetCampaign) => (c.starts_at || c.ends_at ? `${dfmt(c.starts_at) || "…"} – ${dfmt(c.ends_at) || L("ไม่มีกำหนด", "open-ended", "不限")}` : L("ไม่มีกำหนดเวลา", "No end date", "无期限"));
  const benefit = (c: SheetCampaign) => c.promo_type === "gift" ? L("ของแถม", "Gift", "赠品")
    : c.discount_type === "percent" ? L(`ลด ${c.discount_value}%`, `${c.discount_value}% off`, `减 ${c.discount_value}%`) : L(`ลด ${formatTHB(c.discount_value, false)}`, `${formatTHB(c.discount_value, false)} off`, `减 ${formatTHB(c.discount_value, false)}`);

  // แคมเปญที่อยู่ในขอบเขตตัวกรอง (ยังไม่กรองตามคำค้น)
  const pool = useMemo(() => items.filter((c) => (when === "all" || ["live", "upcoming"].includes(status(c))) && (!giftOnly || c.promo_type === "gift")), [items, when, giftOnly, status]);
  const term = q.trim().toLowerCase();
  const matchIds = useMemo(() => {
    const s = new Set<string>(); if (!term) return s;
    for (const c of pool) for (const r of [...c.eligible_products, ...c.gift_products] as Ref[]) if (`${r.sku} ${r.name ?? ""}`.toLowerCase().includes(term)) s.add(pidOf(r));
    return s;
  }, [pool, term]);
  const shown = useMemo(() => pool.filter((c) => (!campId || c.id === campId) && (!term || !focusOnly || ([...c.eligible_products, ...c.gift_products] as Ref[]).some((r) => matchIds.has(pidOf(r))))), [pool, campId, term, focusOnly, matchIds]);

  // ---------- จัดวาง: 1 แคมเปญ = 1 แถบ ----------
  const graph = useMemo(() => {
    const nodes: Node[] = [], edges: Edge[] = [], bands: Band[] = [];
    let y = 0;
    shown.forEach((c, bi) => {
      const pids = new Set<string>();
      const mains: (PNode | MoreNode | AnyNode)[] = [];
      if (c.eligible_scope === "all") mains.push({ kind: "any", key: `a${bi}`, x: X0, y: 0, band: bi, minSpend: Number(c.min_spend) || 0 });
      else {
        const list = c.eligible_products as Ref[];
        // สินค้าที่ตรงคำค้นขึ้นก่อน เพื่อไม่ถูกซ่อนใน "+N"
        const sorted = term ? [...list].sort((a, b) => Number(matchIds.has(pidOf(b))) - Number(matchIds.has(pidOf(a)))) : list;
        sorted.slice(0, MAX_MAIN).forEach((r, i) => { pids.add(pidOf(r)); mains.push({ kind: "prod", key: `m${bi}-${i}`, pid: pidOf(r), ref: r, x: X0, y: 0, role: "main", band: bi }); });
        list.forEach((r) => pids.add(pidOf(r)));
        if (list.length > MAX_MAIN) mains.push({ kind: "more", key: `mm${bi}`, n: list.length - MAX_MAIN, x: X0, y: 0, band: bi });
      }
      // กลุ่มของแถม
      const groups: { label: string; pick: boolean; benefit?: boolean; members: Ref[] }[] = [];
      if (c.promo_type === "gift") {
        const gifts = c.gift_products as Ref[];
        const byG = new Map<string, Ref[]>();
        for (const g of gifts) if (g.gift_group) { const a = byG.get(g.gift_group) ?? []; a.push(g); byG.set(g.gift_group, a); }
        for (const [name, m] of byG) groups.push({ label: name, pick: true, members: [...m].sort((a, b) => (a.gift_priority ?? 0) - (b.gift_priority ?? 0)) });
        const fixed = gifts.filter((g) => !g.gift_group);
        if (fixed.length) groups.push({ label: "", pick: false, members: fixed });
        gifts.forEach((g) => pids.add(pidOf(g)));
      } else groups.push({ label: benefit(c), pick: false, benefit: true, members: [] });

      const rowH = PH + GAP;
      const rightRows = groups.reduce((s, g) => s + Math.max(1, g.members.length), 0);
      const leftH = mains.length * rowH - GAP, rightH = rightRows * rowH - GAP + (groups.length - 1) * 10;
      const h = Math.max(leftH, rightH, CH) + 28;
      const top = y + 14;
      const camp: CNode = { kind: "camp", key: `c${bi}`, x: X1, y: top + (h - 28 - CH) / 2, band: bi, c, st: status(c) };
      nodes.push(camp);
      let my = top + (h - 28 - leftH) / 2;
      for (const m of mains) { m.y = my; my += rowH; nodes.push(m); edges.push({ key: `e${m.key}`, from: m, to: camp, band: bi, tone: "main" }); }
      let gy = top + (h - 28 - rightH) / 2;
      groups.forEach((g, gi) => {
        const rows = Math.max(1, g.members.length), span = rows * rowH - GAP;
        const label = g.benefit ? g.label : g.pick ? L(`เลือกได้ 1 ตัว · ${g.label}`, `Pick 1 · ${g.label}`, `任选1件 · ${g.label}`) : L("แถมทุกตัว", "All included", "全部赠送");
        const gn: GNode = { kind: "group", key: `g${bi}-${gi}`, x: X2, y: gy + (span - GH) / 2, band: bi, label, pick: g.pick, benefit: g.benefit, count: g.members.length };
        nodes.push(gn); edges.push({ key: `e${gn.key}`, from: camp, to: gn, band: bi, tone: "gift" });
        g.members.forEach((r, i) => {
          const pn: PNode = { kind: "prod", key: `p${bi}-${gi}-${i}`, pid: pidOf(r), ref: r, x: X3, y: gy + i * rowH, role: "gift", rank: g.pick ? i + 1 : undefined, pick: g.pick, band: bi };
          nodes.push(pn);
          edges.push({ key: `e${pn.key}`, from: gn, to: pn, band: bi, dashed: g.pick && i > 0, tone: g.pick && i > 0 ? "backup" : "gift", label: g.pick ? (i === 0 ? L("ตัวหลัก", "1st", "首选") : L(`สำรอง ${i}`, `Backup ${i}`, `备选 ${i}`)) : undefined });
        });
        gy += span + GAP + 10;
      });
      bands.push({ i: bi, c, y, h, pids });
      y += h + BAND_GAP;
    });
    return { nodes, edges, bands, height: Math.max(y - BAND_GAP, 200) };
  }, [shown, term, matchIds, status, L]); // eslint-disable-line react-hooks/exhaustive-deps

  // รูป/ราคา/สต๊อก ของสินค้าที่อยู่บนแผนผัง (≤200 ตัว)
  const idsKey = useMemo(() => [...new Set(graph.nodes.flatMap((n) => (n.kind === "prod" && n.ref.product_id ? [n.ref.product_id] : [])))].filter((id) => !(id in info)).slice(0, 200).join(","), [graph, info]);
  useEffect(() => {
    if (!idsKey) return; let off = false;
    void fetch(`/api/admin/campaigns?link_info=${idsKey}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { info: {} })).then((j) => {
      if (off) return; const got = (j.info ?? {}) as Record<string, Info>;
      // ตัวที่ไม่ได้ข้อมูล (ไม่มีสิทธิ์/ไม่พบ) ใส่ค่าว่างไว้ กันยิงซ้ำ
      setInfo((p) => { const n = { ...p, ...got }; for (const id of idsKey.split(",")) if (!(id in n)) n[id] = { price: NaN, image_url: null, qty: NaN, branches: 0 }; return n; });
    }).catch(() => {});
    return () => { off = true; };
  }, [idsKey]);

  const hl = useMemo(() => { const s = new Set(matchIds); if (hover) s.add(hover); return s; }, [matchIds, hover]);
  const bandActive = (b: number) => !hl.size || [...hl].some((id) => graph.bands[b]?.pids.has(id));

  // ---------- ซูม / เลื่อน ----------
  const boxRef = useRef<HTMLDivElement>(null), svgRef = useRef<SVGSVGElement>(null);
  const [tf, setTf] = useState({ k: 1, x: 16, y: 16 });
  const fit = useCallback(() => {
    const el = boxRef.current; if (!el) return;
    const cw = el.clientWidth - 32, ch = el.clientHeight - 32;
    const k = Math.max(0.2, Math.min(1.1, cw / TOTAL_W, Math.max(ch, 360) / graph.height));
    setTf({ k, x: 16 + Math.max(0, (cw - TOTAL_W * k) / 2), y: 16 + Math.max(0, (ch - graph.height * k) / 2) });
  }, [graph.height]);
  useEffect(() => { if (mode === "map") fit(); }, [fit, mode, shown.length]);
  const zoomAt = useCallback((f: number, cx?: number, cy?: number) => setTf((t) => {
    const el = boxRef.current; const px = cx ?? (el ? el.clientWidth / 2 : 0), py = cy ?? (el ? el.clientHeight / 2 : 0);
    const k = Math.min(3, Math.max(0.15, t.k * f));
    return { k, x: px - ((px - t.x) * k) / t.k, y: py - ((py - t.y) * k) / t.k };
  }), []);
  useEffect(() => {
    const el = boxRef.current; if (!el || mode !== "map") return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else setTf((t) => ({ ...t, x: t.x - e.deltaX, y: t.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, mode]);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null);

  // ---------- ดาวน์โหลด PNG ----------
  const exportPng = async () => {
    const svg = svgRef.current; if (!svg) return;
    setBusy(true);
    try {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      const src = svg.querySelectorAll<SVGElement>("*"), dst = clone.querySelectorAll<SVGElement>("*");
      src.forEach((el, i) => {
        const cs = getComputedStyle(el), d = dst[i];
        for (const p of ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-weight", "font-family"]) d.style.setProperty(p, cs.getPropertyValue(p));
      });
      const g = clone.querySelector("[data-root]"); g?.setAttribute("transform", "translate(16,16)");
      const W = TOTAL_W + 32, H = graph.height + 32;
      clone.setAttribute("width", String(W)); clone.setAttribute("height", String(H)); clone.setAttribute("viewBox", `0 0 ${W} ${H}`);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      // รูปต้องฝังเป็น data URL ไม่งั้น canvas ถูกล็อก — โหลดไม่ได้ก็ตัดรูปออก (เหลืออักษรย่อ)
      await Promise.all([...clone.querySelectorAll("image")].map(async (im) => {
        try {
          const href = im.getAttribute("href") ?? ""; const r = await fetch(href); if (!r.ok) throw 0;
          const b = await r.blob(); if (!b.type.startsWith("image/")) throw 0;
          const data = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(b); });
          im.setAttribute("href", data);
        } catch { im.remove(); }
      }));
      const bg = getComputedStyle(boxRef.current ?? document.body).backgroundColor || "#fff";
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("svg")); img.src = url; });
      const scale = 2, cv = document.createElement("canvas"); cv.width = W * scale; cv.height = H * scale;
      const ctx = cv.getContext("2d")!; ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height); ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const a = document.createElement("a"); a.download = `promo-map-${today}.png`; a.href = cv.toDataURL("image/png"); a.click();
    } catch { alert(L("ดาวน์โหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง", "Could not export the image — please retry", "导出图片失败，请重试")); }
    finally { setBusy(false); }
  };

  // ---------- โหนด ----------
  const stockText = (i?: Info) => !i || Number.isNaN(i.qty) ? null : i.qty > 0 ? L(`มี ${formatInt(i.qty)} · ${i.branches} สาขา`, `${formatInt(i.qty)} in ${i.branches} br.`, `${formatInt(i.qty)} · ${i.branches} 店`) : L("หมดทุกสาขา", "Out of stock", "全部缺货");
  const prodBox = (n: PNode) => {
    const i = n.ref.product_id ? info[n.ref.product_id] : undefined;
    const img = i?.image_url || skuImageUrl(n.ref.sku);
    const on = hl.has(n.pid), st = stockText(i), out = i && !Number.isNaN(i.qty) && i.qty <= 0;
    const name = n.ref.name ?? n.ref.sku, cid = `clip-${n.key}`;
    return (
      <g transform={`translate(${n.x},${n.y})`} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); if (!drag.current?.moved) setSel(n.ref); }}
        onMouseEnter={() => setHover(n.pid)} onMouseLeave={() => setHover(null)}>
        <title>{`${name}\n${n.ref.sku}`}</title>
        <rect width={PW} height={PH} rx={12} style={{ fill: "var(--pm-surface)", stroke: on ? "var(--pm-hl)" : n.role === "gift" ? "var(--pm-gift-line)" : "var(--pm-line)", strokeWidth: on ? 2.5 : 1 }} />
        <clipPath id={cid}><rect x={8} y={8} width={50} height={50} rx={9} /></clipPath>
        <rect x={8} y={8} width={50} height={50} rx={9} style={{ fill: "var(--pm-surface2)" }} />
        <text x={33} y={38} textAnchor="middle" style={{ fill: "var(--pm-muted)", fontSize: 14, fontWeight: 700 }}>{initials(name)}</text>
        {img ? <image href={img} x={8} y={8} width={50} height={50} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${cid})`} /> : null}
        <text x={66} y={21} style={{ fill: "var(--pm-ink)", fontSize: 12, fontWeight: 600 }}>{trunc(name, 24)}</text>
        <text x={66} y={36} style={{ fill: "var(--pm-muted)", fontSize: 10.5, fontFamily: "ui-monospace, monospace" }}>{trunc(n.ref.sku, 20)}{n.role === "gift" ? `  ×${n.ref.gift_qty ?? 1}` : ""}</text>
        <text x={66} y={53} style={{ fontSize: 10.5 }}>
          {i && !Number.isNaN(i.price) ? <tspan style={{ fill: i.price > 0 ? "var(--pm-ink)" : "var(--pm-muted)", fontWeight: 600 }}>{i.price > 0 ? formatTHB(i.price) : L("ยังไม่ตั้งราคา", "No price", "未定价")}</tspan> : null}
          {st ? <tspan dx={i && !Number.isNaN(i.price) ? 8 : 0} style={{ fill: out ? "var(--pm-danger)" : "var(--pm-ok)", fontWeight: 600 }}>{st}</tspan> : null}
        </text>
        {n.rank ? <g transform={`translate(${PW - 30},-8)`}><rect width={36} height={18} rx={9} style={{ fill: n.rank === 1 ? "var(--pm-brand)" : "var(--pm-surface2)", stroke: "var(--pm-line)" }} /><text x={18} y={12.5} textAnchor="middle" style={{ fontSize: 10, fontWeight: 700, fill: n.rank === 1 ? "var(--pm-brand-ink)" : "var(--pm-muted)" }}>#{n.rank}</text></g> : null}
        {n.ref.is_active === false ? <g transform="translate(8,-8)"><rect width={54} height={16} rx={8} style={{ fill: "var(--pm-warn-bg)" }} /><text x={27} y={11.5} textAnchor="middle" style={{ fontSize: 9.5, fontWeight: 700, fill: "var(--pm-warn)" }}>{L("ปิดขาย", "Inactive", "未上架")}</text></g> : null}
      </g>);
  };
  const nodeEl = (n: Node) => {
    if (n.kind === "prod") return prodBox(n);
    if (n.kind === "more") return (
      <g transform={`translate(${n.x},${n.y})`}><rect width={PW} height={PH} rx={12} style={{ fill: "var(--pm-surface2)", stroke: "var(--pm-line)", strokeDasharray: "4 4" }} />
        <text x={PW / 2} y={PH / 2 + 4} textAnchor="middle" style={{ fill: "var(--pm-muted)", fontSize: 12, fontWeight: 600 }}>{L(`+ อีก ${n.n} สินค้า (ค้นหาเพื่อดู)`, `+ ${n.n} more (search to see)`, `+ 另 ${n.n} 件（搜索查看）`)}</text></g>);
    if (n.kind === "any") return (
      <g transform={`translate(${n.x},${n.y})`}><rect width={PW} height={PH} rx={12} style={{ fill: "var(--pm-surface2)", stroke: "var(--pm-line)" }} />
        <text x={16} y={28} style={{ fill: "var(--pm-ink)", fontSize: 12.5, fontWeight: 700 }}>{L("ซื้อสินค้าใดก็ได้", "Any product", "任意商品")}</text>
        <text x={16} y={47} style={{ fill: "var(--pm-muted)", fontSize: 11 }}>{n.minSpend > 0 ? L(`ยอดครบ ${formatTHB(n.minSpend, false)}`, `Spend ≥ ${formatTHB(n.minSpend, false)}`, `满 ${formatTHB(n.minSpend, false)}`) : L("ทั้งบิล", "Whole bill", "整单")}</text></g>);
    if (n.kind === "group") return (
      <g transform={`translate(${n.x},${n.y})`}><rect width={GW} height={GH} rx={GH / 2} style={{ fill: n.benefit ? "var(--pm-disc-bg)" : n.pick ? "var(--pm-pick-bg)" : "var(--pm-gift-bg)", stroke: n.benefit ? "var(--pm-disc-line)" : "var(--pm-gift-line)" }} />
        <text x={GW / 2} y={n.benefit ? GH / 2 + 4 : 23} textAnchor="middle" style={{ fill: "var(--pm-ink)", fontSize: 11.5, fontWeight: 700 }}>{trunc(n.label, 28)}</text>
        {!n.benefit ? <text x={GW / 2} y={40} textAnchor="middle" style={{ fill: "var(--pm-muted)", fontSize: 10 }}>{n.pick ? L(`${n.count} ตัวเลือก · ลำดับ = สำรอง`, `${n.count} options · order = fallback`, `${n.count} 个选项 · 顺序=备选`) : L(`${n.count} รายการ ได้ครบ`, `${n.count} item(s) given`, `${n.count} 件全赠`)}</text> : null}
      </g>);
    const c = n.c;
    return (
      <g transform={`translate(${n.x},${n.y})`} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); if (!drag.current?.moved) onOpen(c); }}>
        <title>{L("กดเพื่อแก้ไขโปรนี้", "Click to edit this promotion", "点击编辑")}</title>
        <rect width={CW} height={CH} rx={16} style={{ fill: "var(--pm-camp-bg)", stroke: "var(--pm-brand)", strokeWidth: 1.5 }} />
        <clipPath id={`cc-${n.key}`}><rect x={10} y={10} width={42} height={42} rx={10} /></clipPath>
        <rect x={10} y={10} width={42} height={42} rx={10} style={{ fill: "var(--pm-brand)" }} />
        <text x={31} y={37} textAnchor="middle" style={{ fill: "var(--pm-brand-ink)", fontSize: 16, fontWeight: 700 }}>{c.promo_type === "gift" ? "🎁" : "%"}</text>
        {c.cover_url ? <image href={c.cover_url} x={10} y={10} width={42} height={42} preserveAspectRatio="xMidYMid slice" clipPath={`url(#cc-${n.key})`} /> : null}
        <text x={60} y={25} style={{ fill: "var(--pm-ink)", fontSize: 12.5, fontWeight: 700 }}>{trunc(c.name, 29)}</text>
        <text x={60} y={42} style={{ fill: "var(--pm-muted)", fontSize: 10.5 }}>{trunc(`${benefit(c)}${c.code ? ` · ${c.code}` : c.is_automatic ? ` · ${L("อัตโนมัติ", "auto", "自动")}` : ""}`, 30)}</text>
        <text x={12} y={70} style={{ fill: "var(--pm-muted)", fontSize: 10.5 }}>{trunc(period(c), 38)}</text>
        <g transform="translate(12,76)"><rect width={64} height={15} rx={7.5} style={{ fill: stColor[n.st], opacity: 0.18 }} /><text x={32} y={11} textAnchor="middle" style={{ fill: stColor[n.st], fontSize: 9.5, fontWeight: 700 }}>{stLabel(n.st)}</text></g>
        {c.brand_ids?.length ? <text x={84} y={87} style={{ fill: "var(--pm-brand)", fontSize: 10, fontWeight: 600 }}>{trunc(c.brand_ids.map(brandName).join(", "), 24)}</text> : null}
      </g>);
  };
  const edgePath = (e: Edge) => {
    const w = (n: Node) => (n.kind === "camp" ? CW : n.kind === "group" ? GW : PW), hh = (n: Node) => (n.kind === "camp" ? CH : n.kind === "group" ? GH : PH);
    const x1 = e.from.x + w(e.from), y1 = e.from.y + hh(e.from) / 2, x2 = e.to.x, y2 = e.to.y + hh(e.to) / 2, mx = (x1 + x2) / 2;
    return { d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`, lx: x2 - 30, ly: y2 - 9 };
  };

  // ---------- ข้อมูลแผงรายละเอียดสินค้า ----------
  const selLinks = useMemo(() => {
    if (!sel) return [];
    const id = pidOf(sel), out: { c: SheetCampaign; role: "main" | "gift"; r: Ref; rank?: number }[] = [];
    for (const c of items) {
      if (c.eligible_scope !== "all" && (c.eligible_products as Ref[]).some((r) => pidOf(r) === id)) out.push({ c, role: "main", r: sel });
      const gifts = c.gift_products as Ref[]; const g = gifts.find((r) => pidOf(r) === id);
      if (g && c.promo_type === "gift") out.push({ c, role: "gift", r: g, rank: g.gift_group ? gifts.filter((x) => x.gift_group === g.gift_group).sort((a, b) => (a.gift_priority ?? 0) - (b.gift_priority ?? 0)).indexOf(g) + 1 : undefined });
    }
    return out;
  }, [sel, items]);
  const selInfo = sel?.product_id ? info[sel.product_id] : undefined;

  const seg = (on: boolean, onClick: () => void, t: React.ReactNode, guide?: string) => <button data-guide={guide} onClick={onClick} className={`h-8 px-3 rounded-[10px] text-[12px] inline-flex items-center gap-1.5 ${on ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{t}</button>;

  return (
    <div className="space-y-3 promo-map">
      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="promo-map-search" className="relative w-full sm:w-72"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นสินค้า / SKU เพื่อดูว่าผูกกับอะไร", "Search a product / SKU to see its links", "搜索商品/SKU 查看关联")} className="w-full h-9 pl-8 pr-7 rounded-xl border border-line bg-surface text-[12.5px]" />
          {q ? <button onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><X size={13} /></button> : null}</div>
        <select value={campId} onChange={(e) => setCampId(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px] max-w-[16rem]">
          <option value="">{L(`ทุกแคมเปญ (${pool.length})`, `All campaigns (${pool.length})`, `全部活动（${pool.length}）`)}</option>
          {pool.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{seg(when === "now", () => setWhen("now"), L("ใช้อยู่ + ตั้งเวลาไว้", "Live + scheduled", "进行中+已排期"))}{seg(when === "all", () => setWhen("all"), L("ทั้งหมด", "All", "全部"))}</div>
        <label className="inline-flex items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" checked={giftOnly} onChange={(e) => setGiftOnly(e.target.checked)} />{L("เฉพาะโปรของแถม", "Gift promos only", "仅赠品促销")}</label>
        {term ? <label className="inline-flex items-center gap-1.5 text-[12px] text-muted"><input type="checkbox" checked={focusOnly} onChange={(e) => setFocusOnly(e.target.checked)} />{L("ซ่อนแคมเปญที่ไม่เกี่ยว", "Hide unrelated", "隐藏无关活动")}</label> : null}
        <div className="ml-auto inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
          {seg(mode === "map", () => setMode("map"), <><Network size={13} />{L("แผนผัง", "Map", "关系图")}</>)}{seg(mode === "list", () => setMode("list"), <><List size={13} />{L("รายการ", "List", "列表")}</>)}
        </div>
      </div>
      {term ? <p className="text-[12px] text-muted">{matchIds.size ? L(`พบสินค้าที่ตรง ${matchIds.size} ตัว ใน ${graph.bands.filter((b) => bandActive(b.i)).length} แคมเปญ (กรอบสีเหลือง)`, `${matchIds.size} matching product(s) in ${graph.bands.filter((b) => bandActive(b.i)).length} campaign(s) (yellow outline)`, `匹配 ${matchIds.size} 件商品，涉及 ${graph.bands.filter((b) => bandActive(b.i)).length} 个活动`) : L("ไม่พบสินค้านี้ในแคมเปญใด", "This product is not linked to any campaign", "此商品未关联任何活动")}</p> : null}

      {!shown.length ? (
        <div className="py-14 text-center text-[13px] text-muted rounded-xl border border-line bg-surface"><PackageOpen size={22} className="mx-auto mb-1" />{L("ไม่มีแคมเปญตามตัวกรอง", "No campaigns for this filter", "无匹配活动")}</div>
      ) : mode === "map" ? (
        <div data-guide="promo-map-canvas" ref={boxRef} className="relative h-[70vh] min-h-[420px] rounded-xl border border-line bg-surface overflow-hidden select-none touch-none"
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, tx: tf.x, ty: tf.y, moved: false }; }}
          onPointerMove={(e) => { const d = drag.current; if (!d || e.buttons !== 1) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; if (d.moved) setTf((t) => ({ ...t, x: d.tx + dx, y: d.ty + dy })); }}
          onPointerUp={() => { setTimeout(() => { drag.current = null; }, 0); }}>
          <svg ref={svgRef} width="100%" height="100%" className={drag.current?.moved ? "cursor-grabbing" : "cursor-grab"} style={{ fontFamily: "inherit" }}>
            <g data-root="" transform={`translate(${tf.x},${tf.y}) scale(${tf.k})`}>
              {/* หัวคอลัมน์ */}
              {[[X0, L("ซื้อสินค้านี้", "Buy this", "购买")], [X1, L("แคมเปญ", "Campaign", "活动")], [X2, L("กลุ่มของแถม / สิทธิ์", "Gift group / benefit", "赠品组/权益")], [X3, L("ได้ของแถม", "Get gift", "获得赠品")]].map(([x, t]) => (
                <text key={String(x)} x={Number(x)} y={-2} style={{ fill: "var(--pm-muted)", fontSize: 11, fontWeight: 700, letterSpacing: 0.3 }}>{String(t).toUpperCase()}</text>))}
              {graph.bands.map((b) => <rect key={`b${b.i}`} x={-8} y={b.y + 4} width={TOTAL_W + 16} height={b.h} rx={14} style={{ fill: "var(--pm-band)", opacity: bandActive(b.i) ? 1 : 0.4 }} />)}
              {graph.edges.map((e) => { const p = edgePath(e), act = bandActive(e.band); return (
                <g key={e.key} style={{ opacity: act ? 1 : 0.18 }}>
                  <path d={p.d} style={{ fill: "none", stroke: e.tone === "main" ? "var(--pm-brand)" : e.tone === "backup" ? "var(--pm-muted)" : "var(--pm-gift-line)", strokeWidth: hl.size && act ? 2.2 : 1.6, strokeDasharray: e.dashed ? "5 4" : undefined }} />
                  {e.label ? <text x={p.lx} y={p.ly} textAnchor="middle" style={{ fill: "var(--pm-muted)", fontSize: 9.5, fontWeight: 600 }}>{e.label}</text> : null}
                </g>); })}
              {graph.nodes.map((n) => <g key={n.key} style={{ opacity: bandActive(n.band) ? 1 : 0.25 }}>{nodeEl(n)}</g>)}
            </g>
          </svg>
          <div className="absolute right-3 top-3 flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
            {[[<ZoomIn key="i" size={15} />, () => zoomAt(1.2), L("ซูมเข้า", "Zoom in", "放大")], [<ZoomOut key="o" size={15} />, () => zoomAt(1 / 1.2), L("ซูมออก", "Zoom out", "缩小")], [<Maximize key="f" size={15} />, fit, L("พอดีจอ", "Fit", "适应")]].map(([icon, fn, t], i) => (
              <button key={i} onClick={fn as () => void} title={String(t)} className="h-8 w-8 grid place-items-center rounded-lg border border-line bg-surface shadow-sm text-muted hover:text-ink">{icon as React.ReactNode}</button>))}
            <button data-guide="promo-map-export" onClick={() => void exportPng()} disabled={busy} title={L("ดาวน์โหลดเป็นรูป PNG", "Download as PNG", "下载 PNG")} className="h-8 w-8 grid place-items-center rounded-lg border border-line bg-surface shadow-sm text-muted hover:text-ink disabled:opacity-50">{busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}</button>
          </div>
          <div className="absolute left-3 bottom-2 text-[10.5px] text-muted bg-surface/80 rounded-md px-1.5 py-0.5 pointer-events-none">{L("ลากเพื่อเลื่อน · Ctrl/⌘ + ล้อเมาส์ = ซูม · กดกล่องเพื่อดูรายละเอียด", "Drag to pan · Ctrl/⌘ + wheel = zoom · click a box for details", "拖动平移 · Ctrl/⌘+滚轮缩放 · 点击查看详情")} · {Math.round(tf.k * 100)}%</div>
        </div>
      ) : (
        <div data-guide="promo-map-list" className="space-y-2.5">
          {graph.bands.map((b) => { const c = b.c, st = status(c), gifts = c.gift_products as Ref[]; return (
            <div key={c.id} className={`rounded-xl border border-line bg-surface p-3 space-y-2 ${bandActive(b.i) ? "" : "opacity-50"}`}>
              <button onClick={() => onOpen(c)} className="w-full text-left flex items-start gap-2">
                <span className="h-9 w-9 shrink-0 rounded-lg bg-brand text-brandInk grid place-items-center">{c.promo_type === "gift" ? <Gift size={16} /> : <Tag size={16} />}</span>
                <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold truncate">{c.name}</span>
                  <span className="block text-[11px] text-muted">{benefit(c)} · {period(c)} · <span style={{ color: stColor[st] }} className="font-semibold">{stLabel(st)}</span></span></span>
                <Pencil size={13} className="text-muted mt-1" />
              </button>
              <div className="text-[11px] font-semibold text-muted">{L("ซื้อ", "Buy", "购买")}</div>
              <div className="flex flex-wrap gap-1.5">{c.eligible_scope === "all" ? <span className="text-[12px]">{L("สินค้าใดก็ได้", "Any product", "任意商品")}{Number(c.min_spend) > 0 ? ` · ${L("ครบ", "≥", "满")} ${formatTHB(c.min_spend, false)}` : ""}</span>
                : (c.eligible_products as Ref[]).map((r) => <MiniProd key={pidOf(r)} r={r} on={hl.has(pidOf(r))} onClick={() => setSel(r)} />)}</div>
              {c.promo_type === "gift" ? <>
                <div className="text-[11px] font-semibold text-muted">{L("ได้ของแถม", "Get", "获得")}</div>
                <div className="flex flex-wrap gap-1.5">{[...gifts].sort((a, b2) => String(a.gift_group ?? "~").localeCompare(String(b2.gift_group ?? "~")) || (a.gift_priority ?? 0) - (b2.gift_priority ?? 0)).map((r) => (
                  <MiniProd key={pidOf(r)} r={r} on={hl.has(pidOf(r))} onClick={() => setSel(r)} tag={r.gift_group ? `${r.gift_group} #${gifts.filter((x) => x.gift_group === r.gift_group).sort((a, b2) => (a.gift_priority ?? 0) - (b2.gift_priority ?? 0)).indexOf(r) + 1}` : `×${r.gift_qty ?? 1}`} />))}</div>
              </> : null}
            </div>); })}
        </div>
      )}

      <p className="text-[11.5px] text-muted flex flex-wrap gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-5 bg-brand" />{L("สินค้าหลัก → แคมเปญ", "Main product → campaign", "主商品 → 活动")}</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-5 rounded-full promo-map-pick border" />{L("เลือกได้ 1 ตัว (#1 ตัวหลัก, #2+ สำรองเมื่อหมด)", "Pick 1 (#1 first choice, #2+ backups when out)", "任选1件（#1首选，#2+缺货备选）")}</span>
        <span className="inline-flex items-center gap-1"><span className="h-0 w-5 border-t-2 border-dashed border-muted" />{L("เส้นประ = ตัวสำรอง", "Dashed = backup", "虚线=备选")}</span>
        <span>{L("ตัวเลขสต๊อก = ขายได้รวมทุกสาขาที่คุณเห็น", "Stock = sellable across all branches", "库存 = 所有门店可售合计")}</span>
      </p>

      <Drawer open={!!sel} onClose={() => setSel(null)} width="md" title={sel?.name ?? sel?.sku} subtitle={sel?.sku}>
        {sel ? <div className="p-5 space-y-4">
          <div className="flex gap-3">
            <span className="h-28 w-28 shrink-0 rounded-xl overflow-hidden border border-line bg-surface2"><SkuImage sku={sel.sku} src={selInfo?.image_url} className="h-full w-full" fit="contain" /></span>
            <div className="min-w-0 space-y-1 text-[13px]">
              <div className="font-semibold" translate="no">{sel.name ?? sel.sku}</div>
              <div className="font-mono text-[11.5px] text-muted">{sel.sku}</div>
              {sel.brand_id ? <div className="text-brand text-[12px] font-semibold">{brandName(sel.brand_id)}</div> : null}
              {selInfo && !Number.isNaN(selInfo.price) ? <div>{L("ราคา", "Price", "价格")} <b>{selInfo.price > 0 ? formatTHB(selInfo.price) : L("ยังไม่ตั้งราคา", "No price set", "未定价")}</b></div> : null}
              {stockText(selInfo) ? <div className={selInfo && selInfo.qty > 0 ? "text-ok" : "text-danger"}>{stockText(selInfo)}</div> : null}
            </div>
          </div>
          <div>
            <div className="text-[12px] font-semibold mb-1.5">{L(`ผูกอยู่กับ ${selLinks.length} แคมเปญ`, `Linked to ${selLinks.length} campaign(s)`, `关联 ${selLinks.length} 个活动`)}</div>
            <div className="space-y-1.5">{selLinks.map((l, i) => (
              <button key={i} onClick={() => { setSel(null); onOpen(l.c); }} className="w-full text-left rounded-xl border border-line px-3 py-2 hover:border-brand flex items-center gap-2">
                {l.role === "gift" ? <Gift size={14} className="text-[#8C2F6B] shrink-0" /> : <Tag size={14} className="text-brand shrink-0" />}
                <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{l.c.name}</span>
                  <span className="block text-[11px] text-muted">{l.role === "main" ? L("เป็นสินค้าหลัก (ซื้อแล้วได้สิทธิ์)", "Main product (buy to qualify)", "主商品（购买即享）") : l.r.gift_group ? L(`เป็นของแถม · กลุ่ม ${l.r.gift_group} ลำดับ ${l.rank}${l.rank === 1 ? " (ตัวหลัก)" : " (สำรอง)"}`, `Gift · group ${l.r.gift_group} #${l.rank}${l.rank === 1 ? " (first)" : " (backup)"}`, `赠品 · 组 ${l.r.gift_group} #${l.rank}`) : L(`เป็นของแถม ×${l.r.gift_qty ?? 1} (ได้แน่นอน)`, `Gift ×${l.r.gift_qty ?? 1} (always)`, `赠品 ×${l.r.gift_qty ?? 1}`)} · {stLabel(status(l.c))}</span></span>
                <Pencil size={13} className="text-muted" />
              </button>))}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setQ(sel.sku); setSel(null); }} className="h-9 px-3 rounded-xl bg-brand text-brandInk text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Network size={14} />{L("ไฮไลต์บนแผนผัง", "Highlight on map", "在图中高亮")}</button>
            {onByProduct ? <button onClick={() => { onByProduct(sel.sku); setSel(null); }} className="h-9 px-3 rounded-xl border border-line text-[12.5px] font-semibold">{L("ดูแบบ \"ตามสินค้า\"", "Open in \"By product\"", "按商品查看")}</button> : null}
          </div>
        </div> : null}
      </Drawer>
      <style>{`
        .promo-map { --pm-surface: rgb(var(--c-surface)); --pm-surface2: rgb(var(--c-surface-2)); --pm-line: rgb(var(--c-line)); --pm-ink: rgb(var(--c-ink)); --pm-muted: rgb(var(--c-muted));
          --pm-brand: rgb(var(--c-brand)); --pm-brand-ink: rgb(var(--c-brand-ink)); --pm-ok: rgb(var(--c-ok)); --pm-danger: rgb(var(--c-danger)); --pm-warn: rgb(var(--c-warn)); --pm-warn-bg: rgb(var(--c-warn) / .15);
          --pm-hl: #F5B700; --pm-band: rgb(var(--c-surface-2) / .55); --pm-camp-bg: rgb(var(--c-brand) / .08);
          --pm-gift-line: #D58AB8; --pm-gift-bg: #FBEFF6; --pm-pick-bg: #F3EAFE; --pm-disc-bg: #E6F3FC; --pm-disc-line: #7DB9E0; }
        .dark .promo-map, [data-theme="dark"] .promo-map { --pm-gift-bg: #3A2232; --pm-pick-bg: #2E2540; --pm-disc-bg: #1D3040; --pm-gift-line: #B86A9C; }
        .promo-map-pick { background: var(--pm-pick-bg); border-color: var(--pm-gift-line); }
      `}</style>
    </div>
  );
}

function MiniProd({ r, on, onClick, tag }: { r: Ref; on: boolean; onClick: () => void; tag?: string }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 max-w-full rounded-lg border px-1.5 py-1 text-left ${on ? "border-[#F5B700] ring-2 ring-[#F5B700]/40" : "border-line"} bg-surface`}>
      <span className="h-8 w-8 shrink-0 rounded-md overflow-hidden bg-surface2"><SkuImage sku={r.sku} className="h-full w-full" iconSize={13} /></span>
      <span className="min-w-0"><span className="block text-[11.5px] font-medium truncate max-w-[11rem]" translate="no">{r.name ?? r.sku}</span><span className="block text-[10px] font-mono text-muted truncate max-w-[11rem]">{r.sku}{tag ? ` · ${tag}` : ""}</span></span>
    </button>);
}
