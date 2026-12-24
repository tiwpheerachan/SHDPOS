// งานสาขาที่มอบเป็นรายคน (0184) — ชนิดข้อมูลที่หน้าเว็บและเซิร์ฟเวอร์ใช้ร่วมกัน
import type { CountRun } from "@/lib/server/count-runs";
import type { FormRun } from "@/lib/forms";

export type JobKind = "form" | "count" | "task";
export type JobPerson = { id: string; name: string; photo: string | null; /** คนที่มอบงานให้ */ by: string; by_name: string | null };
/** งานทั่วไป (pos_work_items) บนตารางงานสาขา */
export type BoardTask = { id: string; branch_id: string; branch_name: string; title: string; description: string; status: "todo" | "in_progress" | "blocked" | "done" | "cancelled"; priority: "low" | "normal" | "high" | "urgent"; day: string; due_at: string | null; source: string; people: JobPerson[]; /** สร้างให้ตัวเอง */ own: boolean };
export type StaffRow = { id: string; name: string; role: string; photo: string | null; home: string | null; /** เห็นทุกสาขา (ส่วนกลาง) */ everywhere: boolean; branches: string[] };
export type BoardMeta = { ready: boolean; tasks: BoardTask[]; people: StaffRow[]; categories: { id: string; name: string }[]; can: { form: boolean; count: boolean; task: boolean } };
export type CalendarData = { ready: boolean; from: string; to: string; me: string; person: { id: string; name: string; photo: string | null } | null; forms: FormRun[]; counts: CountRun[]; tasks: BoardTask[]; /** หัวหน้า: คนที่เลือกดูได้ */ team: StaffRow[] | null };

export type AssignTask =
  | { kind: "form"; form_id: string; people: string[]; start: string; end: string }
  | { kind: "count"; count_kind: "qty" | "sn" | "choose"; scope_type: "full" | "category" | "brand"; scope_id: string; title: string; people: string[]; start: string; end: string }
  | { kind: "task"; title: string; description: string; priority: "low" | "normal" | "high" | "urgent"; people: string[]; start: string; end: string };
export type AssignCell = { branch_id: string; day: string };
export type SkipWhy = "past" | "brand" | "exists" | "no_person";
export type AssignResult = { added: number; joined: number; skipped: { why: SkipWhy; n: number }[] };

export const worksAt = (p: StaffRow, branch: string) => p.everywhere || p.branches.includes(branch);
export const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
