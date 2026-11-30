"use client";
// =====================================================================
// สิทธิ์รายคอลัมน์ (ต่อคน ต่อหน้า) — ในหน้าต่างแก้ไขผู้ใช้ /admin/permissions
//   ชุดสำเร็จรูป (กดทีเดียว) + สวิตช์รายคอลัมน์ แยกตามหน้า/กลุ่ม · ตัวบังคับจริงอยู่ที่เซิร์ฟเวอร์ (lib/field-access)
// =====================================================================
import { Eye, EyeOff, Sparkles } from "lucide-react";
import { FIELD_PAGES, FIELD_PRESETS, type FieldAccess } from "@/lib/field-access";

type L3 = (th: string, en: string, zh: string) => string;

export function FieldAccessEditor({ L, value, onChange }: { L: L3; value: FieldAccess; onChange: (v: FieldAccess) => void }) {
  const toggle = (page: string, k: string) => {
    const cur = new Set(value[page] ?? []);
    if (cur.has(k)) cur.delete(k); else cur.add(k);
    const next = { ...value }; if (cur.size) next[page] = [...cur]; else delete next[page];
    onChange(next);
  };
  const same = (a: FieldAccess, b: FieldAccess) => Object.keys(FIELD_PAGES).every((p) => JSON.stringify([...(a[p] ?? [])].sort()) === JSON.stringify([...(b[p] ?? [])].sort()));
  const hiddenCount = Object.values(value).reduce((s, x) => s + x.length, 0);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted mr-auto">{L("สิทธิ์รายคอลัมน์", "Column access", "按列权限")} <span className="normal-case font-normal">· {hiddenCount ? L(`ซ่อน ${hiddenCount} ช่อง`, `${hiddenCount} hidden`, `隐藏 ${hiddenCount}`) : L("เห็นทุกช่อง", "all visible", "全部可见")}</span></h4>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-muted inline-flex items-center gap-1 mr-1"><Sparkles size={12} />{L("ชุดสำเร็จรูป", "Presets", "预设")}</span>
        {FIELD_PRESETS.map((p) => (
          <button key={p.id} onClick={() => onChange(p.v)} className={`h-7 px-2.5 rounded-full border text-[11.5px] transition ${same(value, p.v) ? "bg-ink text-surface border-ink" : "border-line text-muted hover:text-ink hover:border-ink/40"}`}>{L(p.th, p.en, p.zh)}</button>
        ))}
      </div>
      {Object.entries(FIELD_PAGES).map(([page, def]) => {
        const groups = [...new Set(def.fields.map((f) => f.group))];
        return (
          <div key={page} className="rounded-2xl border border-line p-3">
            <p className="text-[12.5px] font-semibold mb-2">{L(def.th, def.en, def.zh)}</p>
            <div className="space-y-2">
              {groups.map((g) => (
                <div key={g} className="flex flex-wrap items-start gap-1.5">
                  <span className="w-16 shrink-0 pt-1.5 text-[11px] text-muted">{g}</span>
                  <div className="flex-1 flex flex-wrap gap-1.5">
                    {def.fields.filter((f) => f.group === g).map((f) => {
                      const off = (value[page] ?? []).includes(f.k);
                      return (
                        <button key={f.k} onClick={() => toggle(page, f.k)} title={f.hint ? L(f.hint, f.hint, f.hint) : undefined}
                          className={`h-8 pl-2 pr-2.5 rounded-lg border text-[12px] inline-flex items-center gap-1.5 transition ${off ? "border-danger/40 bg-danger/[0.07] text-danger line-through decoration-danger/50" : "border-line bg-surface hover:border-ink/40"}`}>
                          {off ? <EyeOff size={13} /> : <Eye size={13} className="text-ok" />}{L(f.th, f.en, f.zh)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <p className="text-[11px] text-muted">{L("ช่องที่ขีดฆ่า = ไม่เห็น · ระบบตัดข้อมูลช่องนั้นที่เซิร์ฟเวอร์ (ตาราง แดชบอร์ด ส่งออก Excel และลิงก์แชร์ของคนนี้)", "Struck = hidden · removed server-side (sheet, dashboard, Excel, and this person's share links)", "划线 = 不可见 · 在服务器端移除（表格、仪表盘、Excel 及此人的分享链接）")}</p>
    </section>
  );
}
