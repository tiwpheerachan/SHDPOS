import type { CountRun } from "@/lib/server/count-runs";

/** รอบนับที่ต้องทำตอนนี้ */
const NOW: CountRun["phase"][] = ["open", "overdue", "counting", "recount"];
export const runIsNow = (r: Pick<CountRun, "phase">) => NOW.includes(r.phase);
