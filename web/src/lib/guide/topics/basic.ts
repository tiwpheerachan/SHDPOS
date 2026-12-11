import type { GuideTopic } from "../types";

// เริ่มต้นใช้งาน — ตัวอย่างรูปแบบหัวข้อ (หมวดอื่นเขียนแบบเดียวกัน)
export const BASIC: GuideTopic[] = [
  {
    id: "basic-tour",
    group: "basic",
    title: ["รู้จักหน้าหลังบ้าน", "Back-office tour", "认识后台"],
    summary: ["เมนู การค้นหา ตัวกรองแบรนด์/สาขา ภาษา และคู่มือ — ใช้ได้ทุกหน้า", "Menu, search, brand/branch filter, language and guides — on every page", "菜单、搜索、品牌/门店筛选、语言和指南 — 每页通用"],
    pages: ["/admin"],
    start: "/admin",
    minutes: 2,
    steps: [
      {
        title: ["ยินดีต้อนรับสู่ SHD POS", "Welcome to SHD POS", "欢迎使用 SHD POS"],
        body: ["คู่มือนี้จะพาดูส่วนสำคัญของหน้าหลังบ้านทีละจุด\nกด \"ถัดไป\" หรือปุ่มลูกศร → บนคีย์บอร์ดเพื่อไปต่อ กด Esc เพื่อออกได้ทุกเมื่อ", "This guide walks you through the key parts of the back office.\nPress \"Next\" or → to continue, Esc to exit anytime.", "本指南将逐一介绍后台的主要部分。\n点击「下一步」或按 → 继续，随时按 Esc 退出。"],
      },
      {
        target: "nav-menu",
        placement: "right",
        title: ["เมนูหลัก", "Main menu", "主菜单"],
        body: ["ทุกงานอยู่ในเมนูนี้ แบ่งเป็นกลุ่ม เช่น ยอดขาย สินค้าและราคา สต๊อก ลูกค้า\nเมนูที่เห็นขึ้นกับสิทธิ์ของแต่ละคน", "Every task lives in this menu, grouped e.g. Sales, Products & prices, Stock, Customers.\nWhat you see depends on your permissions.", "所有功能都在此菜单中，按组划分，如销售、商品与价格、库存、客户。\n可见菜单取决于你的权限。"],
        tip: ["ไม่เห็นเมนูที่ต้องใช้? ขอสิทธิ์จากผู้ดูแลที่หน้า \"สิทธิ์การใช้งาน\"", "Missing a menu? Ask an admin for access on the Permissions page.", "缺少菜单？请管理员在「权限」页开通。"],
      },
      {
        path: "/admin/sales",
        target: "hub-tabs",
        title: ["แท็บย่อยของแต่ละเมนู", "Sub-tabs", "子标签"],
        body: ["เมนูกลุ่มหนึ่งมีหลายหน้าย่อย กดสลับได้จากแถบนี้ เช่น กลุ่มยอดขาย: ยอดขาย › เปรียบเทียบ › ค่าคอมมิชชัน › คืน/เปลี่ยนสินค้า › สินค้ารอผูก SKU (เห็นเฉพาะหน้าที่มีสิทธิ์)", "A menu group has several sub-pages; switch between them here, e.g. the Sales group: Sales › Compare › Commission › Returns › Items awaiting SKU (you only see pages you have rights to).", "一个菜单组有多个子页面，可在此切换，如销售组：销售 › 对比 › 佣金 › 退换货 › 待绑定 SKU（仅显示有权限的页面）。"],
      },
      {
        target: "global-search",
        title: ["ค้นหาทุกอย่าง", "Search everything", "全局搜索"],
        body: ["พิมพ์ชื่อหน้า เลขบิล SKU หรือคำถาม แล้วระบบพาไปที่นั่น\nปุ่มลัด: Ctrl + K (Mac: ⌘ + K)", "Type a page name, bill number, SKU or a question and jump straight there.\nShortcut: Ctrl + K (Mac: ⌘ + K)", "输入页面名、单号、SKU 或问题，直接跳转。\n快捷键：Ctrl + K（Mac：⌘ + K）"],
      },
      {
        target: "notif-bell",
        action: "click",
        title: ["กระดิ่งแจ้งเตือนงาน", "Task notifications bell", "任务通知铃铛"],
        body: ["ตัวเลขบนกระดิ่ง = งาน/คำขอที่ยังไม่อ่าน เช่น งานที่ถูกมอบหมาย คำขออนุมัติ รอบนับที่ต้องตรวจ — กดเพื่อเปิดกล่องแจ้งเตือนใต้ไอคอน", "The number on the bell = unread tasks/requests, e.g. assigned work, approval requests, counts to review — press it to open the list under the icon.", "铃铛上的数字=未读任务/请求，如分派工作、审批请求、待审核盘点 — 点击在图标下打开通知列表。"],
      },
      {
        target: "notif-panel",
        title: ["กล่องแจ้งเตือน", "The notifications list", "通知列表"],
        body: ["กดรายการเพื่อไปที่งานนั้นทันที · \"อ่านทั้งหมด\" ล้างตัวเลข · ปุ่มล่างสุดเปิดหน้า \"งานของฉัน\" · กดที่ว่างหรือ Esc เพื่อปิด", "Click an item to jump straight to it · \"Mark all read\" clears the count · the bottom button opens \"My work\" · click outside or press Esc to close.", "点条目直接跳转 · “全部已读”清除数字 · 底部按钮打开“我的工作” · 点空白处或 Esc 关闭。"],
        tip: ["ไม่มีรายการ = ไม่มีงานค้าง · จุดส้มบนกระดิ่ง = เชื่อมต่อไม่สำเร็จ ลองรีเฟรชหน้า", "Empty = nothing pending · an orange dot on the bell = couldn't connect, try refreshing.", "为空=没有待办 · 铃铛橙点=连接失败，请刷新。"],
      },
      {
        target: "scope-filter",
        title: ["เลือกแบรนด์ / สาขา", "Pick brand / branch", "选择品牌/门店"],
        body: ["กรองข้อมูลทั้งหน้าให้เหลือเฉพาะแบรนด์หรือสาขาที่สนใจ ใช้ได้กับรายงานเกือบทุกหน้า", "Narrow every report on the page to the brands or branches you care about.", "将页面数据筛选为关注的品牌或门店，适用于大多数报表。"],
      },
      {
        target: "guide-button",
        title: ["ปุ่มคู่มือ", "Guide button", "指南按钮"],
        body: ["กดปุ่มนี้เมื่อไหร่ก็ได้ เพื่อเลือกเรื่องที่อยากเรียน เช่น เพิ่มสินค้า แชร์รายงาน โอนสินค้า\nจุดสีม่วงกระพริบ = หน้านี้มีคู่มือที่ยังไม่เคยเปิด\nแผงรายการคู่มือขยายได้: ลากขอบซ้ายของแผง หรือกดปุ่มขยายมุมขวาบน (กว้างพอจะเรียงเป็น 2–3 คอลัมน์ · ดับเบิลคลิกขอบ = ขนาดเดิม)", "Press this anytime to pick something to learn — add a product, share a report, transfer stock…\nA blinking purple dot = this page has guides you haven't opened.\nThe guide panel is resizable: drag its left edge or use the expand button (wide = 2–3 columns · double-click the edge to reset).", "随时点击，选择想学的内容 — 添加商品、分享报表、调拨…\n紫色闪烁点 = 本页有未查看的指南。\n指南面板可调宽：拖动左边缘或点展开按钮（够宽时 2–3 列 · 双击边缘还原）。"],
      },
      {
        target: "guide-mode",
        title: ["2 โหมด: อธิบาย / พาทำ", "Two modes: Explain / Practice", "两种模式：讲解 / 实操"],
        body: ["อธิบาย = อ่านทีละขั้น ระบบชี้ให้ดูว่าอะไรอยู่ตรงไหน\nพาทำ (ไม่บันทึกจริง) = ลองกด ลองกรอกบนหน้าจริงได้เต็มที่ ทุกการบันทึกถูกจำลอง ไม่มีอะไรเข้าระบบจริง (แถบสีเขียวด้านบนจอบอกว่าอยู่ในโหมดนี้)\nสลับได้ทุกขั้นระหว่างเรียน", "Explain = read step by step with highlights.\nPractice (not saved) = click and type on the real page; every save is simulated, nothing reaches the system (a green bar at the top shows you're in it).\nSwitch anytime during a lesson.", "讲解 = 逐步阅读并高亮位置。\n实操（不保存）= 在真实页面随意点击输入，所有保存仅模拟，不会进入系统（顶部绿色条提示）。\n学习中随时切换。"],
        tip: ["ในโหมดพาทำ ช่องที่ให้ลองกรอกไม่บังคับ — กด \"ถัดไป\" ระบบจะใส่ตัวอย่างให้ดูเอง · ขั้นที่ต้องกดปุ่มมีปุ่ม \"ทำให้ดู\" ให้ระบบกดแทน", "In Practice mode typing is optional — press Next and we fill in an example · button steps have \"Show me\" to click for you.", "实操模式中输入非必填 — 点下一步自动填入示例 · 按钮步骤可点「演示」代为点击。"],
      },
      {
        target: "guide-lang",
        title: ["เปลี่ยนภาษาระหว่างเรียน", "Switch language mid-lesson", "学习中切换语言"],
        body: ["กด ไทย / EN / 中 ที่หัวกล่องนี้ คำอธิบาย เสียงอ่าน และทั้งหน้าจอเปลี่ยนภาษาทันที โดยยังอยู่ขั้นเดิม", "Tap the language buttons (Thai / EN / 中) at the top of this box — text, read-aloud and the whole screen switch instantly, staying on the same step.", "点击此框顶部的语言按钮（泰 / EN / 中），说明、朗读与整个界面即时切换，停留在当前步骤。"],
      },
      {
        target: "guide-voice",
        title: ["โหมดลำโพง: ให้อ่านออกเสียง", "Speaker mode: read aloud", "朗读模式"],
        body: ["กดรูปลำโพง 🔊 ที่มุมกล่องนี้ ระบบจะอ่านทุกขั้นให้ฟังตามภาษาที่เลือก (ไทย / English / 中文) ปุ่มเปลี่ยนเป็นสีม่วงและมีคลื่นเสียงขยับขณะอ่าน · แถบด้านล่างมีปุ่ม \"ฟังอีกครั้ง\" และเมนูความเร็ว 0.75x–1.5x\nถ้าตั้งเสียง AI ไว้ จะได้เสียงธรรมชาติ (ป้าย AI) ไม่งั้นใช้เสียงของเครื่อง ฟรี · จำการตั้งค่าไว้ให้ครั้งถัดไป", "Tap the 🔊 icon in the corner of this box and every step is read aloud in your language (Thai / English / Chinese). The button turns purple with moving sound waves while reading · below are \"Play again\" and a 0.75x–1.5x speed menu.\nWith AI voice set up you get a natural voice (AI tag); otherwise your device voice, free · settings are remembered.", "点击此框角落的 🔊，系统按所选语言（泰/英/中）朗读每一步，朗读时按钮变紫并显示声波 · 下方有「再听一遍」与 0.75x–1.5x 语速菜单。\n若已配置 AI 语音则为自然人声（AI 标签），否则用设备语音，免费 · 记住设置。"],
        tip: ["ไม่มีเสียง? ใช้ Chrome หรือเพิ่มเสียงภาษาไทย/จีนในตั้งค่าเครื่อง · ในแบบทดสอบกดปุ่ม 🔊 ข้างโจทย์เพื่อฟังโจทย์และตัวเลือก", "No sound? Use Chrome or add a Thai/Chinese voice in system settings · in quizzes, tap 🔊 next to a question to hear it.", "没有声音？请用 Chrome 或在系统设置添加泰语/中文语音 · 测验中点题目旁 🔊 收听。"],
      },
      {
        target: "language",
        title: ["เปลี่ยนภาษา", "Change language", "切换语言"],
        body: ["สลับ ไทย / English / 中文 ได้ทันที ทั้งเมนู ปุ่ม และข้อความแจ้งเตือน", "Switch Thai / English / Chinese instantly — menus, buttons and messages.", "即时切换 泰语/英语/中文 — 菜单、按钮和提示。"],
      },
      {
        title: ["พร้อมแล้ว!", "You're ready!", "准备就绪！"],
        body: ["ลองเปิดคู่มือของหน้าที่ใช้งานบ่อย เช่น \"ขายสินค้า\" หรือ \"ดูยอดขาย\" ได้จากปุ่มคู่มือ", "Next, open the guide for a page you use often — e.g. \"Make a sale\" or \"Read sales\".", "接下来可打开常用页面的指南，如「收银销售」或「查看销售」。"],
      },
    ],
  },
];
