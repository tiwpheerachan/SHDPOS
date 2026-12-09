"use client";
// ข้อมูลหน้ายอดขาย/ผลงานพนักงาน: โหมดจริง = บิลจากระบบกลาง (/api/admin/sales-data) ตามช่วงวันที่
//   โหมดสาธิต = ข้อมูลในเครื่อง (Dexie) · สาขา/แบรนด์/พนักงาน มาจากแหล่งเดียวกับบิล (ไม่ปน id สาธิต)
import { useEffect, useMemo, useRef, useState } from "react";
import { isLiveMode } from "@/lib/supabase/client";
import { tr } from "@/lib/i18n/tr";
import { listOrders, listEmployees } from "@/lib/data/repo";
import { useAdminScope } from "@/components/admin/filters";
import type { Branch, Brand, Employee, Order } from "@/lib/types";
import { expandLegacy, expandLegacyDaily, type LegacyCompact, type LegacyDaily } from "@/lib/legacy-expand";

// แคชในหน่วยความจำ: กลับมาหน้าเดิม/สลับแท็บ = แสดงทันที แล้วรีเฟรชเบื้องหลัง · ช่วงที่แคบกว่าช่วงที่โหลดไว้ = ตัดจากแคชเลย ไม่ต้องโหลดใหม่
type Loaded = Omit<SalesData, "live" | "loading" | "error"> & { from: number; to: number; at: number; need: string };
const CACHE: Loaded[] = [];
const FRESH_MS = 5 * 60_000;
// ช่วงเดียวกัน (คลาดไม่เกิน 2 นาที เพราะ "30 วัน" นับถึงตอนนี้) = ใช้ได้เลย · ช่วงย่อย = แสดงก่อนระหว่างโหลดจริง (ช่วงก่อนหน้า/เทียบ % ต่างกัน)
function fromCache(from: Date, to: Date, need: string): (Loaded & { exact: boolean }) | null {
  const near = (a: number, b: number) => Math.abs(a - b) <= 120_000;
  // แยกแคชตามสิทธิ์ที่ขอ (need=finance ตัดกับสิทธิ์การเงิน) — ห้ามใช้ข้อมูลที่โหลดด้วยสิทธิ์กว้างกว่าข้ามหน้า
  const exact = CACHE.find((c) => c.need === need && near(c.from, +from) && near(c.to, +to));
  if (exact) return { ...exact, exact: true };
  const hit = CACHE.filter((c) => c.need === need && c.from <= +from && c.to >= +to - 120_000).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0];
  if (!hit) return null;
  const f = from.toISOString(), t = to.toISOString();
  return { ...hit, orders: hit.orders.filter((o) => o.created_at >= f && o.created_at <= t), exact: false };
}
function remember(x: Loaded) { CACHE.unshift(x); if (CACHE.length > 4) CACHE.length = 4; }

async function loadLive(from: Date, to: Date, need?: string): Promise<Loaded> {
  // ตั้งเวลาหมด 90 วิ (เซิร์ฟเวอร์ค้าง/เน็ตหลุด) → แสดงข้อผิดพลาดให้กดรีเฟรชได้ แทนการหมุน "กำลังโหลด" ไม่จบ
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 90_000);
  let r: Response, j: { error?: string } & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    r = await fetch(`/api/admin/sales-data?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}${need ? `&need=${need}` : ""}`, { cache: "no-store", signal: ctl.signal });
    j = await r.json();
  } catch (e) {
    throw Error(ctl.signal.aborted ? tr("โหลดยอดขายนานเกินไป — ลองกดรีเฟรชอีกครั้ง", "Loading sales took too long — please refresh", "加载销售数据超时 — 请刷新重试") : e instanceof Error ? e.message : String(e));
  } finally { clearTimeout(timer); }
  if (!r.ok) throw Error(j.error);
  const lk = j.legacy ? expandLegacy(j.legacy as LegacyCompact) : { orders: [], pseudoBranches: [], pseudoEmployees: [] };
  const lp = j.legacy_prev ? expandLegacyDaily(j.legacy_prev as LegacyDaily) : [];
  return { orders: [...j.orders, ...lk.orders], branches: [...j.branches, ...lk.pseudoBranches], brands: j.brands, employees: [...j.employees, ...lk.pseudoEmployees], positions: j.positions ?? [],
    adjustments: j.adjustments ?? [], prev: [...(j.prev ?? []), ...lp], truncated: j.truncated, from: +from, to: +to, at: Date.now(), need: need ?? "" };
}

export type Adjustment = { branch_id: string; kind: "return" | "void" | "credit_note"; amount: number; at: string };
/** n = จำนวนบิลที่แถวนี้แทน (ระบบเดิมส่งมาเป็นยอดรวมรายวัน) — ไม่มี = 1 */
export type PrevOrder = { branch_id: string; grand_total: number; status: string; channel: string; created_at: string; n?: number; source?: "pos" | "lark" };
/** ตำแหน่งจากผังองค์กร (โหมดจริง: จากเซิร์ฟเวอร์ · โหมดสาธิต: null = ให้หน้าโหลดเอง) */
export type OrgPosition = { branch_id: string; employee_id: string; title: string };
export type SalesData = { orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; positions: OrgPosition[] | null; adjustments: Adjustment[]; prev: PrevOrder[]; loading: boolean; error: string; truncated: boolean; live: boolean };

/** opts.nonce เปลี่ยน = บังคับโหลดใหม่จากเซิร์ฟเวอร์ (ปุ่มรีเฟรช) ไม่ใช้แคช */
export function useSalesData(range: { from: Date; to: Date }, opts: { enabled?: boolean; nonce?: number; need?: "finance" } = {}): SalesData {
  const need = opts.need ?? "";
  const enabled = opts.enabled !== false;
  const nonce = opts.nonce ?? 0;
  const seenNonce = useRef(nonce);
  const live = typeof window !== "undefined" && isLiveMode();
  const scope = useAdminScope();
  const [state, setState] = useState<Omit<SalesData, "live">>({ orders: [], branches: [], brands: [], employees: [], positions: null, adjustments: [], prev: [], loading: true, error: "", truncated: false });
  const key = `${range.from.toISOString().slice(0, 16)}|${range.to.toISOString().slice(0, 16)}`;
  // เปิดหน้าค้างไว้ → รีเฟรชเบื้องหลังทุก 5 นาที (ระบบเดิมอัปเดตทุก 15 นาที) โดยข้อมูลเดิมยังแสดงอยู่
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => { if (document.visibilityState === "visible") setTick((t) => t + 1); }, FRESH_MS);
    return () => clearInterval(id);
  }, [live]);
  useEffect(() => {
    let alive = true;
    if (!enabled) return () => { alive = false; };
    const cached = live ? fromCache(range.from, range.to, need) : null;
    const forced = seenNonce.current !== nonce; seenNonce.current = nonce;
    const fresh = !forced && !!cached?.exact && Date.now() - cached.at < FRESH_MS - 5_000;
    if (cached) setState({ ...cached, loading: !fresh, error: "" });
    else setState((s) => ({ ...s, loading: true, error: "" }));
    if (fresh) return () => { alive = false; };
    void (async () => {
      try {
        if (live) {
          const x = await loadLive(range.from, range.to, need || undefined);
          remember(x);
          if (alive) setState({ ...x, loading: false, error: "" });
        } else {
          const [o, e] = await Promise.all([listOrders(), listEmployees()]);
          if (alive) setState({ orders: o, branches: [], brands: [], employees: e, positions: null, adjustments: [], prev: [], loading: false, error: "", truncated: false });
        }
      } catch (e) { if (alive) setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : tr("โหลดไม่สำเร็จ", "Failed to load", "加载失败") })); }
    })();
    return () => { alive = false; };
  }, [key, live, tick, enabled, nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => live ? { ...state, live } : { ...state, branches: scope.branches, brands: scope.brands, live }, [state, live, scope.branches, scope.brands]);
}
