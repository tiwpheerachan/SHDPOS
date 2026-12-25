"use client";
// กลุ่ม & หัวหน้า: การ์ดกลุ่ม (วงแหวนความคืบหน้า · หัวหน้า · สมาชิก) + แผงจัดการ
//   ผู้ดูแล (guide.manage): สร้าง/แก้/ลบกลุ่ม ตั้งใครเป็นหัวหน้าก็ได้ (ตัวเองไม่ต้องเป็น) · หัวหน้ากลุ่ม: เพิ่มหัวหน้า/สมาชิก เอาสมาชิกออก (ถอดหัวหน้าเดิมไม่ได้)
import { useEffect, useState } from "react";
import { BarChart3, Crown, Loader2, Lock, Plus, Save, Search, Settings2, Trash2, UserMinus, Users, UsersRound, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Drawer } from "@/components/ui";
import { listBrands } from "@/lib/data/repo";
import { summarize } from "@/lib/guide/report-stats";
import { Face, PersonSearch, type Found } from "@/components/guide/people";
import { FaceStack, Ring, post, type Admin, type Group, type Member } from "@/components/guide/learning-shared";

type Brand = { id: string; name: string };
export function useGroupBrands(scope: string[] | null) {
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => { void listBrands().then((bs) => setBrands([...new Map(bs.map((b) => [b.id, { id: b.id, name: b.name }])).values()].filter((b) => !scope || scope.includes(b.id)))).catch(() => {}); }, [scope]);
  return brands;
}
export const blankGroup = (d: Admin): Group => ({ id: "", name: "", description: null, brand_id: d.brandScope?.[0] ?? null, active: true, members: [], canEdit: true, isLeader: false });

export function LearningGroups({ d, onManage, onReport }: { d: Admin; onManage: (g: Group) => void; onReport: (id: string) => void }) {
  const { L } = useI18n();
  const brands = useGroupBrands(d.brandScope);
  const [q, setQ] = useState("");
  const P = new Map([...(d.guests ?? []), ...d.people].map((p) => [p.key, p])), bname = new Map(brands.map((b) => [b.id, b.name]));
  const stat = new Map(summarize(d.report).byGroup.map((b) => [b.id, b]));
  const face = (m: Member) => ({ key: m.person_key, name: P.get(m.person_key)?.name ?? m.person_key, avatar: P.get(m.person_key)?.avatar });
  const t = q.trim().toLowerCase();
  const list = d.groups.filter((g) => !t || `${g.name} ${g.members.map((m) => face(m).name).join(" ")}`.toLowerCase().includes(t));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64 max-w-full"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหากลุ่มหรือชื่อคน", "Search group or person", "搜索小组或姓名")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <p className="text-[12px] text-muted flex-1 min-w-[200px]">{L("หัวหน้ามีได้หลายคน ทุกคนเห็นรายงานของกลุ่มและเพิ่มคนได้", "A group can have many leaders; each sees its report and can add people", "可有多名组长，均可查看报告并添加人员")}</p>
        {d.manageAll ? <button onClick={() => onManage(blankGroup(d))} data-guide="learn-group-new" className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Plus size={14} />{L("สร้างกลุ่ม", "New group", "新建小组")}</button> : null}
      </div>
      <div data-guide="learn-groups-list">
        {!d.groups.length ? (
          <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
            <span className="mx-auto h-12 w-12 rounded-2xl bg-brand/10 text-brand grid place-items-center"><UsersRound size={22} /></span>
            <p className="mt-3 text-[14px] font-semibold">{L("ยังไม่มีกลุ่ม", "No groups yet", "暂无小组")}</p>
            <p className="mt-1 text-[12.5px] text-muted">{d.manageAll ? L("สร้างกลุ่มแรก เลือกหัวหน้ากี่คนก็ได้ แล้วเพิ่มสมาชิกทีละคนหรือทั้งสาขา", "Create the first group, pick any number of leaders, then add members one by one or by branch", "创建首个小组，选择任意数量组长，再逐个或按门店添加成员") : L("คุณยังไม่ได้เป็นหัวหน้ากลุ่มใด", "You don't lead any group yet", "你尚未担任任何小组组长")}</p>
            {d.manageAll ? <button onClick={() => onManage(blankGroup(d))} className="mt-4 h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5"><Plus size={15} />{L("สร้างกลุ่มแรก", "Create first group", "创建首个小组")}</button> : null}
          </div>) : null}
        {d.groups.length && !list.length ? <p className="py-8 text-center text-[13px] text-muted">{L("ไม่พบกลุ่มที่ค้นหา", "No matching group", "未找到小组")}</p> : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map((g) => {
          const leaders = g.members.filter((m) => m.role === "leader").map(face), mem = g.members.filter((m) => m.role === "member").map(face), s = stat.get(g.id);
          return (
            <div key={g.id} className={`rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3 ${g.active ? "" : "opacity-60"}`}>
              <div className="flex items-start gap-3">
                <Ring pct={s?.required ? s.pct : null} size={58} stroke={6} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold truncate" title={g.name}>{g.name}</p>
                  <p className="text-[12px] text-muted truncate">{[g.brand_id ? bname.get(g.brand_id) : "", g.active ? "" : L("ปิดใช้", "Inactive", "已停用"), s?.required ? L(`ครบ ${s.done}/${s.required} บท`, `${s.done}/${s.required} chapters`, `完成 ${s.done}/${s.required} 章`) : L("ยังไม่กำหนดบท", "No chapters assigned", "未分配章节")].filter(Boolean).join(" · ")}</p>
                  {g.isLeader ? <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warn/10 text-warn text-[11px] font-semibold"><Crown size={10} />{L("คุณเป็นหัวหน้า", "You lead", "你是组长")}</span> : null}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([[L("หัวหน้า", "Leaders", "组长"), leaders, <Crown key="c" size={11} className="text-warn" />], [L("สมาชิก", "Members", "成员"), mem, <Users key="u" size={11} />]] as const).map(([k, xs, icon]) => (
                  <div key={k} className="rounded-xl bg-surface2/50 px-3 py-2 min-w-0"><p className="text-[11px] text-muted flex items-center gap-1 mb-1">{icon}{k} <b className="tnum">{xs.length}</b></p>{xs.length ? <FaceStack people={[...xs]} max={4} size={26} /> : <p className="text-[11.5px] text-muted h-[26px] grid items-center">{L("ยังไม่มี", "None yet", "暂无")}</p>}</div>))}
              </div>
              <div className="flex gap-2 mt-auto">
                <button onClick={() => onReport(g.id)} className="flex-1 h-9 rounded-xl border border-line text-[12.5px] inline-flex items-center justify-center gap-1.5 hover:border-brand/50"><BarChart3 size={14} />{L("ดูรายงาน", "Report", "查看报告")}</button>
                <button onClick={() => onManage(g)} className="flex-1 h-9 rounded-xl border border-line text-[12.5px] inline-flex items-center justify-center gap-1.5 hover:border-brand/50"><Settings2 size={14} />{L("จัดการคน", "Manage people", "管理人员")}</button>
              </div>
            </div>);
        })}</div>
      </div>
    </div>);
}

export function GroupDrawer({ g, d, roleL, onClose, onSaved }: { g: Group; d: Admin; roleL: (r: string) => string; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const brands = useGroupBrands(d.brandScope);
  const [f, setF] = useState({ name: g.name, description: g.description ?? "", brand_id: g.brand_id ?? "", active: g.active });
  const [mem, setMem] = useState<Member[]>(g.members), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false);
  const [add, setAdd] = useState<"leader" | "member" | null>(null), [branch, setBranch] = useState("");
  const [known, setKnown] = useState<Record<string, Found>>(() => Object.fromEntries((d.guests ?? []).map((p) => [p.key, p])));
  const P = new Map(d.people.map((p) => [p.key, p]));
  const isNew = !g.id, has = new Set(mem.map((m) => m.person_key));
  // หัวหน้าเดิม: ถอดได้เฉพาะผู้ดูแล (กันหัวหน้าถอดกันเอง)
  const locked = (k: string) => !d.manageAll && g.members.some((m) => m.person_key === k && m.role === "leader");
  const setRole = (k: string, role: "leader" | "member" | null) => setMem((xs) => (role ? [...xs.filter((x) => x.person_key !== k), { group_id: g.id, person_key: k, role }] : xs.filter((x) => x.person_key !== k)));
  const leaders = mem.filter((m) => m.role === "leader"), members = mem.filter((m) => m.role === "member");
  const branches = [...new Set(d.people.filter((p) => p.active && p.branch).map((p) => p.branch))].sort();
  const bulk = branch ? d.people.filter((p) => p.active && p.branch === branch && !has.has(p.key)) : [];
  const save = async () => {
    if (d.manageAll && !f.name.trim()) { setErr(L("ตั้งชื่อกลุ่มก่อน", "Name the group first", "请先填写小组名称")); return; }
    if (!isNew && !leaders.length) { setErr(L("กลุ่มต้องมีหัวหน้าอย่างน้อย 1 คน", "A group needs at least one leader", "小组至少需要一名组长")); return; }
    setBusy(true); setErr("");
    try {
      let id = g.id;
      if (d.manageAll) { const j = await post({ action: "group_save", group: { id: g.id || undefined, ...f, brand_id: f.brand_id || null, leaders: leaders.map((m) => m.person_key) } }); id = j.id; }
      await post({ action: "members_save", group_id: id, members: mem.map((m) => ({ person_key: m.person_key, role: m.role })) });
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const del = async () => { setBusy(true); try { await post({ action: "group_delete", id: g.id }); onSaved(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setAsking(false); } finally { setBusy(false); } };
  const row = (m: Member) => {
    const k = m.person_key, p = P.get(k), f2 = known[k], name = p?.name ?? f2?.name ?? k, lead = m.role === "leader";
    const sub = [p?.title ?? f2?.title, f2?.dept, p?.branch || f2?.branch, p ? roleL(p.role) : ""].filter(Boolean).join(" · ");
    return (
      <div key={k} className="flex items-center gap-2.5 px-3 py-2 text-[12.5px] border-b border-line/50 last:border-0">
        <Face src={p?.avatar ?? f2?.avatar} name={name} size={30} />
        <span className="flex-1 min-w-0"><span className="block truncate font-medium">{name}</span><span className="block text-[11px] text-muted truncate">{sub || (k.includes("@") ? k : "")}</span>
          {!p ? <span className="block text-[11px] text-warn">{L("ยังไม่มีบัญชีในแอป — จะเข้าดูได้เมื่อได้รับสิทธิ์ใช้งาน", "Not in the app yet — can view once granted access", "尚无账号 — 获授权后方可查看")}</span> : null}</span>
        {locked(k) ? <span className="text-muted" title={L("ถอดหัวหน้าได้เฉพาะผู้ดูแลการเรียน", "Only learning managers can remove a leader", "仅学习管理员可移除组长")}><Lock size={13} /></span> : <>
          <button onClick={() => setRole(k, lead ? "member" : "leader")} className="h-7 px-2 rounded-lg border border-line text-[11px] whitespace-nowrap hover:border-brand/50">{lead ? L("ให้เป็นสมาชิก", "Make member", "设为成员") : L("ตั้งเป็นหัวหน้า", "Make leader", "设为组长")}</button>
          <button onClick={() => setRole(k, null)} className="p-1.5 rounded-md text-muted hover:text-danger hover:bg-danger/10" title={L("เอาออก", "Remove", "移除")} aria-label={L("เอาออก", "Remove", "移除")}><UserMinus size={13} /></button></>}
      </div>);
  };
  const section = (role: "leader" | "member", list: Member[], t: string, sub: string, empty: string) => (
    <section>
      <div className="flex items-end gap-2 mb-1.5">
        <div className="flex-1 min-w-0"><p className="text-[13.5px] font-semibold flex items-center gap-1.5">{role === "leader" ? <Crown size={14} className="text-warn" /> : <Users size={14} className="text-brand" />}{t} <span className="text-muted font-normal tnum">{list.length}</span></p><p className="text-[11.5px] text-muted">{sub}</p></div>
        <button onClick={() => setAdd(add === role ? null : role)} aria-expanded={add === role} data-guide={role === "leader" ? "learn-add-leader" : "learn-add-member"} className={`h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 ${add === role ? "bg-surface2" : "bg-brand/10 text-brand hover:bg-brand/15"}`}>{add === role ? L("เสร็จ", "Done", "完成") : <><Plus size={13} />{role === "leader" ? L("เพิ่มหัวหน้า", "Add leader", "添加组长") : L("เพิ่มสมาชิก", "Add member", "添加成员")}</>}</button>
      </div>
      {add === role ? <div className="mb-2 space-y-2 rounded-2xl border border-brand/30 bg-brand/[0.03] p-3">
        {role === "member" && branches.length ? <div className="flex items-center gap-2 text-[12.5px]"><span className="text-muted">{L("ทั้งสาขา", "Whole branch", "整个门店")}</span><select value={branch} onChange={(e) => setBranch(e.target.value)} className="h-8 flex-1 min-w-0 rounded-lg border border-line bg-surface px-2 text-[12.5px]"><option value="">{L("เลือกสาขา", "Choose a branch", "选择门店")}</option>{branches.map((b) => <option key={b} value={b}>{b}</option>)}</select>
          <button disabled={!bulk.length} onClick={() => { setMem((xs) => [...xs, ...bulk.map((p) => ({ group_id: g.id, person_key: p.key, role: "member" as const }))]); setBranch(""); }} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] font-semibold disabled:opacity-40">{branch ? L(`เพิ่ม ${bulk.length} คน`, `Add ${bulk.length}`, `添加 ${bulk.length} 人`) : L("เพิ่ม", "Add", "添加")}</button></div> : null}
        <PersonSearch autoFocus roleL={roleL} exclude={new Set(mem.filter((m) => m.role === role || locked(m.person_key)).map((m) => m.person_key))} actions={(p) => <button onClick={() => { setKnown((x) => ({ ...x, [p.key]: p })); setRole(p.key, role); }} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] font-semibold">+ {L("เพิ่ม", "Add", "添加")}</button>} />
      </div> : null}
      <div className="rounded-xl border border-line max-h-64 overflow-y-auto">{list.map(row)}{!list.length ? <p className="p-4 text-center text-[12.5px] text-muted">{empty}</p> : null}</div>
    </section>);
  return (
    <Drawer open onClose={onClose} width="lg" title={isNew ? L("สร้างกลุ่มการเรียน", "New learning group", "新建学习小组") : g.name} subtitle={isNew ? undefined : L(`หัวหน้า ${leaders.length} · สมาชิก ${members.length}`, `${leaders.length} leaders · ${members.length} members`, `组长 ${leaders.length} · 成员 ${members.length}`)}
      footer={asking ? <div className="flex flex-wrap items-center gap-2 w-full"><p className="text-[12.5px] flex-1 min-w-[200px]">{L("ลบกลุ่มนี้? บทที่กำหนดและข้อสอบของกลุ่มจะถูกลบถาวร ประวัติและคะแนนรายคนยังอยู่", "Delete this group? Its assignments and questions are permanently removed; personal history stays.", "删除此小组？其分配与试题将永久删除，个人记录保留。")}</p><button onClick={() => setAsking(false)} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ไม่ลบ", "Keep", "不删除")}</button><button onClick={() => void del()} disabled={busy} className="h-10 px-4 rounded-xl bg-danger text-white text-[13px] font-semibold disabled:opacity-50">{L("ลบกลุ่ม", "Delete group", "删除小组")}</button></div>
        : <div className="flex items-center gap-2 w-full">{!isNew && d.manageAll ? <button onClick={() => setAsking(true)} className="h-10 px-3 rounded-xl border border-line text-[13px] text-danger inline-flex items-center gap-1"><Trash2 size={13} />{L("ลบกลุ่ม", "Delete", "删除")}</button> : null}{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        {d.manageAll ? <div className="space-y-3">
          <div data-guide="learn-group-name"><p className="text-[12px] font-semibold text-muted">{L("ชื่อกลุ่ม", "Group name", "小组名称")}</p><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={L("เช่น ทีมขาย MOVA ภาคกลาง", "e.g. MOVA central sales team", "如：MOVA 中部销售组")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><p className="text-[12px] font-semibold text-muted">{L("แบรนด์ (ผู้ดูแลแบรนด์นี้เห็นด้วย)", "Brand (its managers can see it too)", "品牌（该品牌管理员也可见）")}</p><select value={f.brand_id} onChange={(e) => setF({ ...f, brand_id: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-2.5 text-[13px]">{!d.brandScope ? <option value="">{L("ไม่ผูกแบรนด์", "No brand", "不限品牌")}</option> : null}{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <div><p className="text-[12px] font-semibold text-muted">{L("คำอธิบาย (ไม่บังคับ)", "Description (optional)", "说明（可选）")}</p><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
          </div>
          {!isNew ? <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{L("เปิดใช้กลุ่มนี้", "Group is active", "启用此小组")}</label> : null}
        </div> : null}
        <div className="space-y-5" data-guide="learn-group-members">
          {section("leader", leaders, L("หัวหน้า", "Leaders", "组长"), L("เห็นกราฟและผลของทุกคนในกลุ่ม ดาวน์โหลด แชร์ ตรวจข้อเขียน และเพิ่มคนได้", "See everyone's charts and results, download, share, grade and add people", "可查看全组图表与成绩、下载、分享、批改并添加人员"),
            isNew ? L("ยังไม่เลือก — ถ้าบันทึกเลย คุณจะเป็นหัวหน้าให้ก่อน", "None chosen — if you save now, you'll be the leader for now", "未选择 — 若直接保存，将暂由你担任组长") : L("ต้องมีหัวหน้าอย่างน้อย 1 คน", "At least one leader is required", "至少需要一名组长"))}
          {!d.manageAll ? <p className="-mt-3 text-[11.5px] text-muted flex items-center gap-1"><Info size={12} />{L("คุณเพิ่มหัวหน้าได้ แต่ถอดหัวหน้าเดิมได้เฉพาะผู้ดูแลการเรียน", "You can add leaders; only learning managers can remove existing ones", "你可添加组长，移除现有组长仅限学习管理员")}</p> : null}
          {section("member", members, L("สมาชิก", "Members", "成员"), L("คนที่ต้องเรียน เห็นเฉพาะของตัวเอง", "The learners; they see only their own results", "学员，仅可查看自己的成绩"), L("ยังไม่มีสมาชิก — กดเพิ่มสมาชิก", "No members yet — press Add member", "暂无成员 — 点击添加"))}
        </div>
      </div>
    </Drawer>);
}
