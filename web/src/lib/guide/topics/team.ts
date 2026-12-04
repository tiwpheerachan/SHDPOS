import type { GuideTopic } from "../types";

// ทีม & สิทธิ์ — ให้สิทธิ์รายคน · เพิ่มคน · ผังองค์กร/โฟลเดอร์ทีม · สายอนุมัติ · ผลงานพนักงาน
export const TEAM: GuideTopic[] = [
  {
    id: "team-person-perm",
    group: "team",
    title: ["ให้สิทธิ์พนักงานรายคน", "Set one person's permissions", "为个人设置权限"],
    summary: ["ตั้งบทบาท ขอบเขตข้อมูล สาขา PIN และเปิด/ปิดสิทธิ์ทีละข้อ หรือคัดลอกจากคนอื่น", "Set role, data scope, branches, PIN and each permission — or copy from someone else", "设置角色、数据范围、门店、PIN 及逐项权限，或从他人复制"],
    pages: ["/admin/permissions"],
    start: "/admin/permissions",
    minutes: 3,
    perm: "admin.permission_manage",
    steps: [
      {
        title: ["ใครทำอะไรได้บ้าง", "Who can do what", "谁能做什么"],
        body: ["สิทธิ์เริ่มจาก “บทบาท” (เช่น พนักงาน หัวหน้า ผู้จัดการ) แล้วปรับเพิ่ม/ลดเป็นรายข้อให้แต่ละคนได้", "Rights start from a role (staff, supervisor, manager…) and can be adjusted item by item per person.", "权限以「角色」（员工、主管、经理…）为基础，再按个人逐项调整。"],
        tip: ["ต้องล็อกอินด้วยบัญชีกลาง (SSO) จึงจัดการผู้ใช้ได้", "You must sign in with the central (SSO) account to manage users.", "需使用中央账号（SSO）登录才能管理用户。"],
      },
      {
        target: "team-perm-stats",
        title: ["สรุปภาพรวม", "At a glance", "概览"],
        body: ["ใช้งานอยู่ · เข้าด้วย SSO · มี PIN · มีสิทธิ์เฉพาะคน · ปิดใช้งาน — กดการ์ดเพื่อกรองรายชื่อตามนั้น", "Active · SSO login · Has PIN · Custom perms · Deactivated — click a card to filter the list.", "启用 · SSO 登录 · 有 PIN · 特殊权限 · 已停用 — 点击卡片筛选名单。"],
      },
      {
        target: "team-perm-filters",
        title: ["ค้นหาและกรอง", "Search & filter", "搜索与筛选"],
        body: ["ค้นชื่อ อีเมล หรือรหัสพนักงาน และกรองตามบทบาท สาขา ขอบเขต สถานะ วิธีเข้าใช้", "Search by name, email or staff code, and filter by role, branch, scope, status or login method.", "按姓名、邮箱或工号搜索，并按角色、门店、范围、状态、登录方式筛选。"],
      },
      {
        target: "team-user-row",
        action: "click",
        title: ["เปิดคนที่จะแก้", "Open a person", "打开要编辑的人"],
        body: ["กดแถวรายชื่อเพื่อเปิดแผงแก้ไขด้านขวา", "Click a row to open the edit panel on the right.", "点击名单行，在右侧打开编辑面板。"],
      },
      {
        target: "team-copy-access",
        title: ["คัดลอกสิทธิ์จากคนอื่น", "Copy access from someone", "从他人复制权限"],
        body: ["คนใหม่ทำงานเหมือนใคร เลือกชื่อคนนั้น ระบบคัดลอกบทบาท ขอบเขต สาขา และสิทธิ์ทั้งหมดมาให้ แล้วกดบันทึก", "New person does the same job as someone? Pick that name — role, scope, branches and all permissions are copied. Then save.", "新人与某人职责相同？选择该人，系统复制角色、范围、门店和所有权限，然后保存。"],
      },
      {
        target: "team-drawer-profile",
        title: ["บทบาท · ขอบเขต · PIN", "Role · scope · PIN", "角色 · 范围 · PIN"],
        body: ["บทบาทกำหนดสิทธิ์พื้นฐาน · ขอบเขตข้อมูลบอกว่าเห็นแค่ตัวเอง/สาขา/แบรนด์/ทั้งบริษัท · เพดานส่วนลด % · PIN สำหรับล็อกอินหน้าขาย", "Role sets the base rights · Data scope = own/branch/brand/company · Max discount % · PIN for POS login.", "角色决定基础权限 · 数据范围 = 本人/门店/品牌/全公司 · 最大折扣 % · POS 登录 PIN。"],
        tip: ["ขอบเขต “สาขา” ต้องเลือกสาขาที่เข้าถึงได้ด้านล่างด้วย ไม่งั้นจะไม่เห็นข้อมูลอะไรเลย", "With “branch” scope, also pick the branches below — otherwise they'll see nothing.", "范围为「门店」时须在下方选择门店，否则看不到任何数据。"],
      },
      {
        target: "team-drawer-perms",
        title: ["สิทธิ์รายข้อ", "Individual permissions", "逐项权限"],
        body: ["ทุกฟีเจอร์มี 4 ทาง: ตาม role · อนุญาต · อนุมัติก่อน · ห้าม ใต้ชื่อสิทธิ์บอกค่าตามบทบาทไว้ให้เทียบ กรองตามกลุ่มหรือค้นชื่อสิทธิ์ได้", "Each feature has 4 states: By role · Allow · Needs approval · Deny. The role default is shown under each name. Filter by group or search.", "每项功能有 4 种状态：按角色 · 允许 · 需审批 · 禁止。名称下显示角色默认值，可按组筛选或搜索。"],
        tip: ["ปรับเฉพาะข้อที่ต่างจากบทบาทเท่านั้น จะดูแลง่ายกว่า · ปุ่ม “กลับเป็นตามบทบาททั้งหมด” ล้างที่ตั้งเองได้", "Only change what differs from the role — easier to maintain. “Reset all to role” clears custom settings.", "只调整与角色不同的项更易维护。「全部重置」可清除自定义设置。"],
      },
      {
        target: "team-drawer-save",
        title: ["บันทึก", "Save", "保存"],
        body: ["กดบันทึกเพื่อใช้ทันที ติ๊ก “เปิดใช้งาน” ออกถ้าต้องการปิดบัญชีคนนี้", "Save to apply immediately. Untick “Active” to deactivate this account.", "保存后立即生效。取消勾选「启用」可停用该账号。"],
      },
      {
        target: "team-perm-views",
        title: ["ตารางสิทธิ์ทั้งหมด", "Permission matrix", "权限总表"],
        body: ["สลับเป็น “ตารางสิทธิ์” เพื่อดูทุกคน × ทุกสิทธิ์ในตารางเดียว กดช่องเพื่อเปลี่ยนสิทธิ์ได้ทันที", "Switch to Matrix to see everyone × every permission; click a cell to change it.", "切换到「权限表」查看所有人 × 所有权限，点击单元格即可修改。"],
      },
      {
        title: ["ตั้งสิทธิ์เป็นแล้ว!", "Permissions set!", "权限设置完成！"],
        body: ["การเปลี่ยนสิทธิ์ทุกครั้งถูกบันทึกในประวัติการแก้ไข เจ้าของตรวจย้อนหลังได้", "Every permission change is logged in the activity history for owners to review.", "每次权限变更都会记录在操作历史中，老板可事后核查。"],
      },
    ],
  },
  {
    id: "team-add-person",
    group: "team",
    title: ["เพิ่มคนเข้าใช้ระบบ", "Add a person", "添加人员"],
    summary: ["ค้นหาจากระบบกลาง (SSO / Lark) แล้วตั้งบทบาท สาขา และ PIN", "Find them in the central directory (SSO / Lark), then set role, branches and PIN", "从中央系统（SSO / Lark）搜索，再设置角色、门店与 PIN"],
    pages: ["/admin/permissions"],
    start: "/admin/permissions",
    minutes: 2,
    perm: "admin.permission_manage",
    steps: [
      {
        title: ["พนักงานใหม่", "New staff member", "新员工"],
        body: ["คนที่จะใช้ระบบต้องมีบัญชีในระบบกลางของบริษัทก่อน แล้วเราค่อยเพิ่มเข้ามาและให้สิทธิ์", "People need a company central account first; then you add them here and grant access.", "员工需先有公司中央账号，然后在此添加并授权。"],
      },
      {
        target: "team-add-person",
        action: "click",
        title: ["กด “เพิ่มคน”", "Click “Add person”", "点击「添加人员」"],
        body: ["เปิดแผงค้นหาจากระบบกลางด้านขวา", "Opens the central directory search on the right.", "在右侧打开中央系统搜索。"],
      },
      {
        target: "team-add-search",
        title: ["ค้นหาชื่อหรืออีเมล", "Search name or email", "搜索姓名或邮箱"],
        body: ["พิมพ์อย่างน้อย 2 ตัวอักษร แล้วกดชื่อที่ต้องการ ถ้าขึ้น “มีแล้ว · แก้ไข” แปลว่าคนนี้อยู่ในระบบแล้ว กดเพื่อแก้สิทธิ์ได้เลย", "Type at least 2 characters and click the person. “Exists · edit” means they're already in — click to edit.", "至少输入 2 个字符并点击目标人员。显示「已有」表示已在系统中，点击即可编辑。"],
      },
      {
        title: ["ตั้งค่าเริ่มต้นให้คนใหม่", "Set up the new person", "设置新人"],
        body: ["ระบบเปิดแผงแก้ไขให้ทันที ค่าเริ่มต้นคือ บทบาทพนักงาน · ขอบเขตสาขา · ส่วนลดสูงสุด 5% · PIN 1234\nเลือกสาขาที่ทำงาน แล้วกดบันทึก", "The edit panel opens right away. Defaults: staff role · branch scope · max discount 5% · PIN 1234.\nPick their branches, then save.", "编辑面板会立即打开。默认：员工角色 · 门店范围 · 最大折扣 5% · PIN 1234。\n选择工作门店后保存。"],
        tip: ["ให้พนักงานเปลี่ยน PIN 1234 เป็นของตัวเองโดยเร็ว — ห้ามใช้ PIN ร่วมกัน", "Have them change PIN 1234 to their own soon — never share PINs.", "请员工尽快把 1234 改为自己的 PIN — 切勿共用 PIN。"],
      },
      {
        title: ["เพิ่มเรียบร้อย!", "Added!", "添加完成！"],
        body: ["ต้องการให้คนนี้เห็นเฉพาะบางแบรนด์หรือบางคอลัมน์ ตั้งได้ในส่วน “รายแบรนด์” และ “รายคอลัมน์” ของแผงเดียวกัน", "To limit them to certain brands or columns, use the “Per brand” and “Columns” sections in the same panel.", "如需限制其只看某些品牌或列，可在同一面板的「按品牌」「按列」中设置。"],
      },
    ],
  },
  {
    id: "team-org-folders",
    group: "team",
    title: ["ผังองค์กรและโฟลเดอร์ทีม", "Org chart & team folders", "组织架构与团队文件夹"],
    summary: ["ดูทีมของแต่ละร้านแบบโฟลเดอร์ เปิดรายชื่อ แล้วกดคนเพื่อตั้งสิทธิ์ทันที", "Browse each store's team as folders, open the roster, click a person to set access", "以文件夹浏览各门店团队，打开名单，点击人员即可设置权限"],
    pages: ["/admin/org"],
    start: "/admin/org",
    minutes: 2,
    perm: "admin.employee_manage",
    steps: [
      {
        title: ["ทีมของทุกร้านในที่เดียว", "Every store's team in one place", "所有门店团队一处查看"],
        body: ["แต่ละโฟลเดอร์คือหนึ่งร้าน จัดกลุ่มตามแบรนด์ เห็นจำนวนคนในทีมบนหน้าโฟลเดอร์", "Each folder is a store, grouped by brand, with the headcount on the front.", "每个文件夹代表一家门店，按品牌分组，封面显示人数。"],
      },
      {
        target: "team-folder-search",
        title: ["ค้นหาร้านหรือคน", "Search stores or people", "搜索门店或人员"],
        body: ["พิมพ์ชื่อสาขา แบรนด์ หรือชื่อพนักงาน โฟลเดอร์ที่มีคนตรงจะบอกว่า “พบ x”", "Type a store, brand or staff name — matching folders show “match x”.", "输入门店、品牌或员工姓名，匹配的文件夹会显示「匹配 x」。"],
      },
      {
        target: "team-folder-brands",
        title: ["กรองตามแบรนด์", "Filter by brand", "按品牌筛选"],
        body: ["กดชิปแบรนด์เพื่อดูเฉพาะร้านของแบรนด์นั้น", "Click a brand chip to see only its stores.", "点击品牌标签只看该品牌门店。"],
      },
      {
        target: "team-folder",
        action: "click",
        title: ["เปิดโฟลเดอร์ร้าน", "Open a store folder", "打开门店文件夹"],
        body: ["กดโฟลเดอร์เพื่อเปิดดูทีมของร้านนั้น (กดรูปคนในโฟลเดอร์ = เปิดสิทธิ์ของคนนั้นเลย)", "Click a folder to open that store's team (click a person inside to open their access directly).", "点击文件夹打开该门店团队（点击其中人员可直接打开其权限）。"],
      },
      {
        target: "team-roster",
        title: ["รายชื่อทีม", "Team roster", "团队名单"],
        body: ["เห็นทุกคนในร้าน ตำแหน่ง และจำนวนสิทธิ์ที่ตั้งเอง ปุ่ม “รายละเอียดสาขา” ตั้งค่าสาขาได้", "See everyone in the store, their position and custom-permission count. “Branch details” opens branch settings.", "可见门店所有人、职位与特殊权限数。「门店详情」可设置门店。"],
      },
      {
        target: "team-roster-person",
        action: "click",
        title: ["กดคนเพื่อตั้งสิทธิ์", "Click a person to set access", "点击人员设置权限"],
        body: ["กดชื่อสักคน แผงตั้งสิทธิ์จะเปิดด้านขวา", "Click a name — the access panel opens on the right.", "点击任一姓名，右侧会打开权限面板。"],
      },
      {
        target: "team-person-perm",
        title: ["ตั้งสิทธิ์อย่างเร็ว", "Quick access settings", "快速设置权限"],
        body: ["ปรับสิทธิ์รายข้อได้ทันที (ตาม role · อนุญาต · อนุมัติก่อน · ห้าม) ถ้าต้องตั้งละเอียด เช่น แบรนด์/คอลัมน์ กด “หน้ากำหนดสิทธิ์เต็ม”", "Adjust permissions right here (By role · Allow · Needs approval · Deny). For brands/columns, click “Full permissions page”.", "可在此直接调整权限（按角色 · 允许 · 需审批 · 禁止）。品牌/列等详细设置请点「完整权限页」。"],
      },
      {
        target: "team-org-sync",
        title: ["ดึงข้อมูลจาก SSO", "Sync from SSO", "同步 SSO"],
        body: ["มีพนักงานใหม่หรือย้ายสาขาในระบบกลาง กดปุ่มนี้เพื่อดึงข้อมูลล่าสุดเข้ามา", "New hires or branch moves in the central system? Click to pull the latest.", "中央系统有新员工或调店时，点此同步最新数据。"],
      },
      {
        title: ["จัดทีมเป็นแล้ว!", "Teams organized!", "团队管理完成！"],
        body: ["ปุ่ม “สายอนุมัติ” ด้านบนใช้ตั้งว่าใครอนุมัติใบโอนของแต่ละแบรนด์/สาขา — ดูเรื่อง “ตั้งสายอนุมัติโอนย้าย”", "The “Approval line” button sets who approves transfers per brand/branch — see “Set the transfer approval line”.", "顶部「审批线」用于设置各品牌/门店调拨的审批人 — 请看「设置调拨审批线」。"],
      },
    ],
  },
  {
    id: "team-approval-line",
    group: "team",
    title: ["ตั้งสายอนุมัติโอนย้าย", "Set the transfer approval line", "设置调拨审批线"],
    summary: ["กำหนดว่าใครกดอนุมัติใบโอนของสาขาต้นทางได้ ตามแบรนด์ หรือเฉพาะสาขา", "Decide who can approve transfers from a source branch — by brand or per branch", "按品牌或门店设置谁可审批调出门店的调拨单"],
    pages: ["/admin/org"],
    start: "/admin/org",
    minutes: 2,
    perm: "admin.employee_manage",
    steps: [
      {
        title: ["ใครอนุมัติใบโอน", "Who approves transfers", "谁审批调拨"],
        body: ["ทุกคนสร้างคำขอโอนได้ แต่ของจะเริ่มเคลื่อนเมื่อคนในสายอนุมัติของสาขาต้นทางกดอนุมัติเท่านั้น", "Anyone can request a transfer, but goods move only after someone on the source branch's approval line approves.", "任何人都可申请调拨，但只有调出门店审批线上的人批准后货物才会移动。"],
      },
      {
        target: "team-org-approval",
        action: "click",
        title: ["กด “สายอนุมัติ”", "Click “Approval line”", "点击「审批线」"],
        body: ["เปิดหน้าตั้งค่าสายอนุมัติ", "Opens the approval line settings.", "打开审批线设置。"],
      },
      {
        target: "team-approval-mode",
        title: ["ตามแบรนด์ หรือ ตามสาขา", "By brand or by branch", "按品牌或按门店"],
        body: ["ตามแบรนด์ = ครอบทุกสาขาของแบรนด์ · ตามสาขา = เฉพาะสาขานั้น (ตั้งทับของแบรนด์ได้)", "By brand = covers every branch of the brand · By branch = that branch only (can override the brand).", "按品牌 = 覆盖该品牌所有门店 · 按门店 = 仅该门店（可覆盖品牌设置）。"],
        tip: ["ถ้ายังไม่ตั้ง ระบบจะใช้สิทธิ์ “อนุมัติโอน” เดิมของแต่ละคนแทน", "If not set, the system falls back to each person's “approve transfer” permission.", "未设置时，系统沿用每人原有的「审批调拨」权限。"],
      },
      {
        target: "team-approval-edit",
        action: "click",
        title: ["แก้ไขผู้อนุมัติ", "Edit approvers", "编辑审批人"],
        body: ["กด “แก้ไข” ที่แบรนด์ที่ต้องการ", "Click “Edit” on the brand you want.", "在目标品牌上点击「编辑」。"],
      },
      {
        title: ["เลือกคน แล้วบันทึก", "Pick people, then save", "选择人员并保存"],
        body: ["ค้นชื่อหรือตำแหน่ง ติ๊กคนที่อนุมัติได้ (เลือกหลายคนได้ เผื่อคนหลักไม่อยู่) แล้วกด “บันทึก”\nถ้าตั้งระดับสาขา ติ๊ก “ใช้เฉพาะรายชื่อนี้” เพื่อไม่รวมผู้อนุมัติของแบรนด์", "Search names or roles, tick who can approve (pick several in case someone's away), then Save.\nAt branch level, tick “Use only these” to exclude brand approvers.", "搜索姓名或职位，勾选可审批人员（可多选以防主审批人不在），然后保存。\n门店级可勾选「仅用本名单」以排除品牌审批人。"],
      },
      {
        title: ["สายอนุมัติพร้อมแล้ว!", "Approval line ready!", "审批线已就绪！"],
        body: ["ในแต่ละสาขาจะเห็นบรรทัด “อนุมัติได้จริง” บอกรายชื่อที่กดอนุมัติได้ตอนนี้", "Each branch shows a “Can approve” line listing who can approve right now.", "每个门店都会显示「实际可审批」名单。"],
      },
    ],
  },
  {
    id: "team-staff-performance",
    group: "team",
    title: ["ดูผลงานพนักงาน", "View staff performance", "查看员工业绩"],
    summary: ["อันดับยอดขายรายคน เทียบทีม และแดชบอร์ดรายบุคคล (แนวโน้ม สินค้าขายดี บิลล่าสุด)", "Sales ranking per person, vs team, and a personal dashboard (trend, top products, recent bills)", "个人销售排名、团队对比及个人仪表盘（趋势、畅销品、最近单据）"],
    pages: ["/admin/sales", "/admin/employees"],
    start: "/admin/sales?tab=staff",
    minutes: 2,
    perm: "report.employee_perf",
    steps: [
      {
        title: ["ใครขายได้เท่าไร", "Who sold how much", "谁卖了多少"],
        body: ["ผลงานพนักงานอยู่ในหน้ายอดขาย แท็บ “ผลงานพนักงาน” ใช้ตัวกรองช่วงวันที่/สาขาเดียวกับหน้ายอดขาย", "Staff performance lives in Sales › Staff performance and uses the same date/branch filters.", "员工业绩位于 销售 ›「员工业绩」，使用与销售页相同的日期/门店筛选。"],
      },
      {
        target: "staff-views",
        title: ["สามมุมมอง", "Three views", "三种视图"],
        body: ["แดชบอร์ด · ตาราง (ละเอียด เรียงได้) · ตามตำแหน่ง (เทียบคนตำแหน่งเดียวกันข้ามสาขา/แบรนด์)", "Dashboard · Table (detailed, sortable) · By position (compare same role across branches/brands).", "仪表盘 · 表格（详细可排序）· 按职位（跨门店/品牌对比同职位）。"],
      },
      {
        target: "staff-kpis",
        title: ["ภาพรวมทีม", "Team summary", "团队概览"],
        body: ["จำนวนพนักงาน ยอดขายรวม ยอดเฉลี่ยต่อบิล และการ์ดพนักงานยอดเยี่ยม (กดเพื่อเปิดผลงานคนนั้น)", "Headcount, total sales, average bill and the top performer card (click it to open their dashboard).", "员工数、总销售额、客单价及最佳员工卡片（点击打开其仪表盘）。"],
      },
      {
        target: "staff-ranking",
        title: ["อันดับยอดขาย", "Sales ranking", "销售排名"],
        body: ["เรียงจากขายมากไปน้อย พร้อมตำแหน่ง สาขา และจำนวนบิล", "Ranked by sales with role, branch and bill count.", "按销售额排序，附职位、门店和单数。"],
        tip: ["กรณีเข้ากะพร้อมกันหลายคน ยอดจะนับตามพนักงานขายที่บันทึกในบิล", "When several people share a shift, sales count toward the salesperson recorded on the bill.", "多人同班时，按单据上记录的销售员计算。"],
      },
      {
        target: "staff-person",
        action: "click",
        title: ["เปิดผลงานรายคน", "Open a person", "打开个人业绩"],
        body: ["กดชื่อสักคนเพื่อดูแดชบอร์ดของคนนั้น", "Click a name to see their personal dashboard.", "点击任一姓名查看其个人仪表盘。"],
      },
      {
        target: "staff-profile",
        title: ["แดชบอร์ดรายบุคคล", "Personal dashboard", "个人仪表盘"],
        body: ["โปรไฟล์ ยอดขาย สัดส่วนของทีม เทียบค่าเฉลี่ย ช่วงเวลาขายดี ด้านล่างมีแนวโน้ม สินค้าขายดีของคนนี้ และบิลล่าสุด (กดดูที่มาของบิลได้)", "Profile, sales, share of team, vs average and peak hour. Below: trend, their top products and recent bills (click to trace).", "个人资料、销售额、团队占比、对比平均与高峰时段。下方有趋势、其畅销商品和最近单据（可点击追溯）。"],
        tip: ["ปุ่มก่อนหน้า/ถัดไปด้านบนใช้ไล่ดูทีละคนได้เร็ว · ลิงก์หน้านี้ส่งให้หัวหน้าได้ (?person=)", "Use previous/next at the top to step through people · The page link can be shared (?person=).", "顶部的上一个/下一个可快速逐人查看 · 页面链接可分享（?person=）。"],
      },
      {
        title: ["ดูผลงานเป็นแล้ว!", "Performance, covered!", "学会看业绩了！"],
        body: ["อยากเทียบสองคนแบบละเอียด ไปหน้า “เทียบผล” เลือกเทียบ “พนักงานขาย”", "To compare two people in depth, open Compare and choose Salesperson.", "想深入对比两人，请到「对比」页选择「销售员」。"],
      },
    ],
  },
];
