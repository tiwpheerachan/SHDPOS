// งานทั่วไป (pos_work_items) ในรูปที่ตารางงานสาขาและปฏิทินรายคนใช้ — วันของงาน = วันครบกำหนด (ไม่มีกำหนด = วันที่สร้าง)
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BoardTask } from "@/lib/jobs";
import { cards } from "@/lib/server/job-people";
import { bkkToday } from "@/lib/count-schedule";

type Row = { id: string; branch_id: string; created_by: string; assigned_to: string; title: string; description: string; status: BoardTask["status"]; priority: BoardTask["priority"]; due_at: string | null; source_kind: string; created_at: string };
export async function loadTasks(sb: SupabaseClient, o: { branches: string[] | null; from: string; to: string; person?: string; manualOnly?: boolean }): Promise<BoardTask[]> {
  const lo = `${o.from}T00:00:00+07:00`, hi = `${o.to}T23:59:59.999+07:00`;
  const read = async (col: "due_at" | "created_at") => {
    const out: Row[] = [];
    for (let off = 0; off < 10_000; off += 1000) {
      let q = sb.from("pos_work_items").select("id,branch_id,created_by,assigned_to,title,description,status,priority,due_at,source_kind,created_at").gte(col, lo).lte(col, hi).order("id").range(off, off + 999);
      if (col === "created_at") q = q.is("due_at", null);
      if (o.person) q = q.eq("assigned_to", o.person);
      if (o.manualOnly) q = q.eq("source_kind", "manual");
      if (o.branches) q = q.in("branch_id", o.branches.length ? o.branches : ["00000000-0000-0000-0000-000000000000"]);
      const r = await q; if (r.error) throw Error(r.error.message);
      out.push(...((r.data ?? []) as unknown as Row[])); if ((r.data ?? []).length < 1000) break;
    }
    return out;
  };
  const rows = (await Promise.all([read("due_at"), read("created_at")])).flat();
  if (!rows.length) return [];
  const [who, B] = await Promise.all([cards(sb, rows.flatMap((r) => [r.assigned_to, r.created_by])), sb.from("branches").select("id,name,name_th").in("id", [...new Set(rows.map((r) => r.branch_id))])]);
  if (B.error) throw Error(B.error.message);
  const bn = new Map((B.data ?? []).map((b) => [b.id as string, (b.name_th as string) || (b.name as string)]));
  return rows.map((r) => ({ id: r.id, branch_id: r.branch_id, branch_name: bn.get(r.branch_id) ?? "—", title: r.title, description: r.description, status: r.status, priority: r.priority, day: bkkToday(Date.parse(r.due_at ?? r.created_at)), due_at: r.due_at, source: r.source_kind, own: r.source_kind === "manual" && r.created_by === r.assigned_to,
    people: [{ id: r.assigned_to, name: who.get(r.assigned_to)?.name ?? "—", photo: who.get(r.assigned_to)?.photo ?? null, by: r.created_by, by_name: r.source_kind === "manual" ? who.get(r.created_by)?.name ?? null : null }] }));
}
