// ใครแก้รายชื่อกลุ่มการเรียนได้แค่ไหน + สรุปกราฟรายงาน — npx tsx --tsconfig tsconfig.json scripts/test-learning-groups.ts
import assert from "node:assert/strict";
import { mergeMembers, type MemberIn } from "../src/lib/server/guide";
import { summarize } from "../src/lib/guide/report-stats";
let n = 0; const eq = (t: string, a: unknown, b: unknown) => { assert.deepEqual(a, b, t); n++; };
const L = (k: string): MemberIn => ({ person_key: k, role: "leader" }), M = (k: string): MemberIn => ({ person_key: k, role: "member" });
const show = (x: MemberIn[]) => x.map((m) => `${m.person_key}:${m.role[0]}`).sort().join(" ");
const cur = [L("a"), M("m1"), M("m2")];
eq("หัวหน้าเพิ่มหัวหน้าอีกคนได้", show(mergeMembers(cur, [L("a"), L("b"), M("m1"), M("m2")], false)), "a:l b:l m1:m m2:m");
eq("หัวหน้าเลื่อนสมาชิกเป็นหัวหน้าได้", show(mergeMembers(cur, [L("a"), L("m1"), M("m2")], false)), "a:l m1:l m2:m");
eq("หัวหน้าเอาสมาชิกออกได้", show(mergeMembers(cur, [L("a"), M("m1")], false)), "a:l m1:m");
eq("หัวหน้าถอดหัวหน้าเดิมไม่ได้", show(mergeMembers([L("a"), L("b")], [L("b")], false)), "a:l b:l");
eq("หัวหน้าลดหัวหน้าเดิมเป็นสมาชิกไม่ได้", show(mergeMembers([L("a"), L("b")], [L("b"), M("a")], false)), "a:l b:l");
eq("แอดมินเปลี่ยนหัวหน้าได้", show(mergeMembers(cur, [L("z"), M("m1")], true)), "m1:m z:l");
eq("แอดมินส่งรายชื่อไม่มีหัวหน้า = คงหัวหน้าเดิม", show(mergeMembers(cur, [M("m1")], true)), "a:l m1:m");
const c = (o: object) => ({ topic_id: "learn-my", learned: false, step: null, best: null, attempts: 0, last_pct: null, passed: false, pass_pct: 80, due: null, done: false, overdue: false, ...o });
const r = (name: string, chapters: object[], o: object = {}) => ({ name, role: "staff", branch: "B1", groups: ["g"], chapters: chapters as never, selfStudy: [], required: chapters.length, done: (chapters as { done: boolean }[]).filter((x) => x.done).length, learned: 0, passed: 0, overdue: (chapters as { overdue: boolean }[]).filter((x) => x.overdue).length, avg: null, last: null, ...o });
const s = summarize({ groups: [{ id: "g", name: "G" }], rows: [
  r("done", [c({ done: true, learned: true, passed: true, best: 90 })]), r("late", [c({ overdue: true, best: 40, attempts: 2 })]),
  r("doing", [c({ step: "2/5" })]), r("new", [c({})]), r("self", [], { selfStudy: [{ topic_id: "learn-my", learned: true, best: null, attempts: 0 }] }), r("idle", [])] });
eq("สถานะรายคนไม่ซ้อนกัน", s.status, { done: 1, doing: 1, overdue: 1, new: 1, self: 2 });
eq("ความคืบหน้ารวม 1/4", [s.done, s.required, s.pct], [1, 4, 25]);
eq("สอบไม่ผ่านนับรายบท", [s.topics[0].need, s.topics[0].done, s.topics[0].failed], [4, 1, 1]);
eq("คะแนนลงช่วงถูก", s.scores.map((x) => x.n), [1, 0, 0, 0, 1]);
eq("รายสาขา", s.byBranch.map((x) => [x.label, x.done, x.required]), [["B1", 1, 4]]);
eq("ต้องตาม = คนเลยกำหนดก่อน", s.attention[0].name, "late");
eq("ไม่มีข้อมูลไม่พัง", [summarize({ groups: [], rows: [] }).pct, summarize({ groups: [], rows: [] }).topics.length], [null, 0]);
console.log(`PASS ${n} ข้อ`);
