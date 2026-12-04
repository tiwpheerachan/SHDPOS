import type { GuideTopic } from "../types";

// ตั้งค่า & เชื่อมระบบ — ตั้งค่าระบบ · ร้าน · แบนเนอร์จอลูกค้า · PIN · ตารางสิทธิ์ · ความเคลื่อนไหวสต๊อก
//   คลังกลาง OneWarehouse · นำเข้าแคตตาล็อก · ยอดขายระบบเดิม (Lark/Dataverse) · แคตตาล็อก Dataverse · สถานะการเชื่อมต่อ
export const SYSTEM: GuideTopic[] = [
  // ───────────────────────── ตั้งค่าระบบ ─────────────────────────
  {
    id: "sys-settings",
    group: "system",
    title: ["ตั้งค่าระบบ", "System settings", "系统设置"],
    summary: ["ดูโหมดข้อมูล สั่งซิงก์ ข้อมูลบริษัทบนหัวใบเสร็จ ภาษี และรายชื่อสาขา", "Data mode, sync, company header for receipts, tax and branch list", "数据模式、同步、小票公司抬头、税务与门店列表"],
    pages: ["/admin/settings"],
    start: "/admin/settings",
    minutes: 2,
    steps: [
      {
        title: ["หน้าตั้งค่าระบบ", "System settings page", "系统设置页"],
        body: ["หน้านี้รวมค่าพื้นฐานของทั้งระบบไว้ที่เดียว: เครื่องนี้ต่อข้อมูลจริงหรือโหมดสาธิต มีรายการรอส่งค้างไหม ข้อมูลบริษัทที่พิมพ์บนใบเสร็จ และสาขาทั้งหมด\nเปิดได้จากปุ่ม \"ตั้งค่า\" ท้ายเมนูซ้าย", "This page gathers system-wide basics: live or demo data on this device, any unsent items, the company info printed on receipts, and all branches.\nOpen it from \"Settings\" at the bottom of the left menu.", "此页汇总全系统基础信息：本机是真实数据还是演示模式、是否有待发送项、小票上的公司信息以及所有门店。\n从左侧菜单底部的「设置」进入。"],
      },
      {
        target: "sys-settings-kpis",
        title: ["ตัวเลขสรุป", "Summary numbers", "汇总数字"],
        body: ["จำนวนสาขา · จำนวนแบรนด์ · รายการรอส่งขึ้นเซิร์ฟเวอร์ · รายการที่ส่งไม่สำเร็จ\nถ้า \"ส่งไม่สำเร็จ\" ขึ้นสีแดง แปลว่ามีบิล/ข้อมูลในเครื่องนี้ที่ยังไม่ถึงเซิร์ฟเวอร์", "Branches · brands · items waiting to upload · items that failed.\nA red \"failed\" count means some bills/data on this device haven't reached the server.", "门店数 · 品牌数 · 待上传项 · 失败项。\n「失败」显示红色表示本机仍有单据/数据未到达服务器。"],
        tip: ["ห้ามล้างข้อมูลในเครื่องขณะที่ยังมีรายการรอส่งหรือส่งไม่สำเร็จ ไม่อย่างนั้นบิลที่ค้างจะหายไปด้วย", "Never clear local data while items are pending or failed — unsent bills would be lost.", "有待发送或失败项时切勿清除本机数据，否则未发送的单据会丢失。"],
      },
      {
        target: "sys-settings-datamode",
        title: ["โหมดข้อมูลและการซิงก์", "Data mode & sync", "数据模式与同步"],
        body: ["ป้าย Supabase = เชื่อมฐานข้อมูลจริง · Demo = ข้อมูลอยู่ในเครื่องนี้เท่านั้น\n\"ซิงก์ตอนนี้\" สั่งส่งรายการที่ค้างขึ้นเซิร์ฟเวอร์ทันที ไม่ต้องรอรอบอัตโนมัติ\n\"ล้างข้อมูลในเครื่อง\" ลบข้อมูลที่เก็บในเบราว์เซอร์นี้แล้วโหลดหน้าใหม่", "Supabase badge = connected to the real database · Demo = data lives only on this device.\n\"Sync now\" pushes pending items immediately.\n\"Clear local data\" wipes this browser's stored data and reloads.", "Supabase 标签 = 已连接真实数据库 · Demo = 数据仅在本机。\n「立即同步」马上上传待发送项。\n「清除本机数据」删除此浏览器中的数据并重新加载。"],
        tip: ["กด \"ซิงก์ตอนนี้\" ก่อนทุกครั้งที่จะล้างข้อมูล แล้วดูให้ตัวเลขรอส่งเป็น 0", "Always press \"Sync now\" first and make sure pending is 0 before clearing.", "清除前务必先点「立即同步」，并确认待发送为 0。"],
      },
      {
        target: "sys-settings-company",
        title: ["ข้อมูลบริษัทบนหัวเอกสาร", "Company header", "公司抬头"],
        body: ["ชื่อบริษัท เลขผู้เสียภาษี ที่อยู่ และโทรศัพท์ ที่ใช้เป็นหัวใบเสร็จ/ใบกำกับภาษี\nปุ่มบันทึกกดได้เฉพาะคนที่มีสิทธิ์ \"ตั้งค่าระบบ\" (ระดับ HQ) คนอื่นจะเห็นข้อความแจ้งใต้ปุ่ม", "Company name, tax ID, address and phone used on receipt / tax invoice headers.\nOnly people with the \"System settings\" permission (HQ level) can press Save; others see a note under the button.", "用于小票/税务发票抬头的公司名称、纳税人识别号、地址和电话。\n只有拥有「系统设置」权限（总部级）的人可点保存，其他人会在按钮下看到提示。"],
        tip: ["เลขผู้เสียภาษีต้องตรงกับเอกสารจดทะเบียน 13 หลัก เพราะพิมพ์ลงใบกำกับภาษี", "The tax ID must match the 13-digit registration — it's printed on tax invoices.", "纳税人识别号须与 13 位注册号一致，因为会打印在税务发票上。"],
      },
      {
        target: "sys-settings-tax",
        title: ["ภาษีและเลขเอกสาร", "Tax & document numbers", "税务与单号"],
        body: ["ราคาเป็นแบบรวม VAT 7% แล้ว · ใบกำกับอย่างย่อออกอัตโนมัติทุกบิล · ใบกำกับเต็มรูปออกเมื่อลูกค้าให้เลขผู้เสียภาษี\nเลขเอกสารรันแยกรายสาขา/รายเครื่อง จึงไม่ชนกันแม้ขายตอนออฟไลน์", "Prices include 7% VAT · an abbreviated tax invoice is issued for every bill · a full tax invoice when the customer gives a tax ID.\nDocument numbers run per branch/device, so they never collide even offline.", "价格已含 7% 增值税 · 每单自动开具简式发票 · 客户提供税号时开具完整发票。\n单号按门店/设备分别编号，离线也不会冲突。"],
      },
      {
        target: "sys-settings-branches",
        title: ["รายชื่อสาขา", "Branch list", "门店列表"],
        body: ["ดูรหัสสาขา ชื่อ แบรนด์ จังหวัด และเลขสาขาภาษีของทุกสาขาได้ที่นี่\nเลขสาขาภาษีคือเลขที่พิมพ์บนใบกำกับภาษีของสาขานั้น", "See each branch's code, name, brand, province and tax branch number.\nThe tax branch number is what prints on that branch's tax invoices.", "查看每个门店的编码、名称、品牌、省份和税务分支号。\n税务分支号会打印在该门店的税务发票上。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["จำไว้ 2 ข้อ: เช็กตัวเลขรอส่ง/ส่งไม่สำเร็จเป็นประจำ และซิงก์ก่อนล้างข้อมูลในเครื่องเสมอ", "Two habits: check pending/failed counts regularly, and always sync before clearing local data.", "记住两点：定期检查待发送/失败数量；清除本机数据前一定先同步。"],
      },
    ],
  },

  // ───────────────────────── ร้าน (stores) ─────────────────────────
  {
    id: "sys-stores",
    group: "system",
    title: ["จัดกลุ่มสาขาเป็นร้าน", "Group branches into stores", "将门店归组为店铺"],
    summary: ["สร้างร้าน กำหนดประเภทและแบรนด์หลัก แล้วผูกสาขาเข้าร้าน (บริษัท → แบรนด์ → ร้าน → สาขา)", "Create stores, set type and main brand, then attach branches (Company → Brand → Store → Branch)", "创建店铺，设置类型与主品牌，再关联门店（公司 → 品牌 → 店铺 → 门店）"],
    pages: ["/admin/stores"],
    start: "/admin/stores",
    minutes: 4,
    perm: "admin.permission_manage",
    steps: [
      {
        title: ["ร้านคืออะไร", "What is a store", "什么是店铺"],
        body: ["\"ร้าน\" คือกลุ่มของสาขาที่อยู่ด้วยกัน เช่น ร้านรวมหลายแบรนด์ในห้างเดียว ลำดับคือ บริษัท → แบรนด์ → ร้าน → สาขา → เครื่อง POS\nใช้จัดระเบียบสาขาให้ดูภาพรวมง่ายขึ้น", "A \"store\" groups branches that belong together, e.g. a multi-brand shop in one mall. Hierarchy: Company → Brand → Store → Branch → POS device.\nIt keeps branches organised.", "「店铺」是归在一起的门店组，例如同一商场里的多品牌店。层级：公司 → 品牌 → 店铺 → 门店 → POS 设备。\n用于整理门店。"],
        tip: ["ต้องล็อกอินด้วยบัญชีกลาง (SSO) ที่มีสิทธิ์ผู้ดูแล จึงโหลดและบันทึกร้านได้", "You must be signed in via central SSO with admin rights to load and save stores.", "需使用具管理员权限的中央账号（SSO）登录才能加载和保存店铺。"],
      },
      {
        target: "sys-stores-list",
        title: ["การ์ดร้าน", "Store cards", "店铺卡片"],
        body: ["แต่ละการ์ดบอกชื่อร้าน (ถ้ามีชื่อไทยจะโชว์ชื่อไทยก่อน) รหัส ประเภท แบรนด์หลัก จำนวนสาขา และชื่อสาขาที่อยู่ในร้าน\nการ์ดที่จางลง = ร้านที่ปิดใช้งาน", "Each card shows the name (Thai name first if set), code, type, main brand, branch count and the branches inside.\nA faded card = inactive store.", "每张卡片显示名称（若有泰文名则优先显示）、编码、类型、主品牌、门店数及所含门店。\n变淡的卡片 = 已停用的店铺。"],
      },
      {
        target: "sys-stores-create",
        action: "click",
        title: ["สร้างร้านใหม่", "Create a store", "创建店铺"],
        body: ["กด \"สร้างร้าน\" เพื่อเปิดฟอร์ม (ถ้าจะแก้ร้านเดิม ให้กดรูปดินสอบนการ์ดแทน ฟอร์มเดียวกันจะเปิดพร้อมค่าเดิม)", "Click \"Create store\" to open the form (to edit an existing store, click the pencil on its card — the same form opens pre-filled).", "点「创建店铺」打开表单（要编辑现有店铺，请点卡片上的铅笔，会打开带原值的同一表单）。"],
      },
      {
        target: "sys-stores-name",
        action: "input",
        expect: { minLength: 3, example: "SHD Central World" },
        title: ["ฝึกพิมพ์ชื่อร้าน", "Practise: store name", "练习：店铺名称"],
        body: ["พิมพ์ชื่อร้านในช่อง \"ชื่อร้าน *\" — ช่องนี้จำเป็น ถ้าเว้นว่างปุ่มบันทึกจะกดไม่ได้\nช่อง \"ชื่อไทย\" ข้าง ๆ ใส่หรือไม่ก็ได้ ถ้าใส่ การ์ดจะแสดงชื่อไทยก่อน", "Type the store name in \"Store name *\" — it's required; the Save button stays disabled while it's empty.\nThe \"Thai name\" next to it is optional; if set, the card shows it first.", "在「店铺名称 *」中输入名称 — 必填，空着时保存按钮不可点。\n旁边的「泰文名称」可选，填写后卡片优先显示。"],
        tip: ["การพิมพ์ในฟอร์มยังไม่บันทึกอะไร จนกว่าจะกด \"บันทึก\" — ถ้าแค่ฝึก กด \"ยกเลิก\" ตอนจบได้เลย", "Typing saves nothing until you press \"Save\" — if you're just practising, press \"Cancel\" at the end.", "输入不会保存任何内容，直到按「保存」— 仅练习时最后按「取消」即可。"],
      },
      {
        target: "sys-stores-code",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9-]{3,}$", example: "ST-01" },
        title: ["ฝึกพิมพ์รหัสร้าน", "Practise: store code", "练习：店铺编号"],
        body: ["รหัสร้านใช้ตัวอักษร ตัวเลข และขีด เช่น ST-01 — พิมพ์ตัวเล็กระบบจะเปลี่ยนเป็นตัวใหญ่ให้เอง\nรหัสช่วยให้ค้นและอ้างถึงร้านได้สั้น ๆ ไม่ซ้ำกับชื่อ", "Use letters, digits and dashes, e.g. ST-01 — lowercase is converted to uppercase automatically.\nA code makes the store quick to find and refer to.", "编号使用字母、数字和横线，如 ST-01 — 小写会自动转为大写。\n编号便于快速查找和引用店铺。"],
      },
      {
        target: "sys-stores-type",
        title: ["เลือกประเภทร้าน", "Choose the store type", "选择店铺类型"],
        body: ["ร้านแบรนด์เดียว · ร้านรวมหลายแบรนด์ · แฟรนไชส์ · ออนไลน์ — ค่าเริ่มต้นคือร้านแบรนด์เดียว\nเลือกให้ตรงความจริง เพราะป้ายประเภทจะขึ้นบนการ์ดร้าน", "Single-brand · Multi-brand · Franchise · Online — the default is single-brand.\nPick what's true; the type badge appears on the store card.", "单品牌店 · 多品牌店 · 加盟店 · 线上 — 默认为单品牌店。\n请如实选择，类型标签会显示在卡片上。"],
      },
      {
        target: "sys-stores-brand",
        title: ["แบรนด์หลัก", "Main brand", "主品牌"],
        body: ["ร้านแบรนด์เดียว → เลือกแบรนด์ของร้าน · ร้านรวมหลายแบรนด์ → เลือก \"— ไม่ระบุ —\" ได้\nแบรนด์หลักเป็นแค่ป้ายของร้าน ส่วนแบรนด์ที่สาขาขายได้จริงตั้งแยกในข้อมูลสาขา", "Single-brand → pick its brand · Multi-brand → \"— None —\" is fine.\nThe main brand is only a store label; which brands a branch may sell is set separately on the branch.", "单品牌店 → 选择其品牌 · 多品牌店 → 可选「— 不指定 —」。\n主品牌只是店铺标签；门店可销售的品牌在门店资料中另行设置。"],
      },
      {
        target: "sys-stores-branches",
        title: ["เลือกสาขาในร้าน", "Pick branches", "选择门店"],
        body: ["กดชื่อสาขาให้เป็นสีม่วงเพื่อผูกเข้าร้านนี้ กดซ้ำเพื่อเอาออก\nรายการนี้แสดงเฉพาะสาขาที่ยังไม่มีร้าน หรืออยู่ในร้านที่กำลังแก้ — สาขาหนึ่งอยู่ได้ร้านเดียว", "Tap a branch so it turns purple to attach it; tap again to remove.\nOnly branches without a store (or already in this store) are listed — a branch belongs to one store only.", "点门店名变紫即关联，再点取消。\n仅列出尚无店铺或已属本店铺的门店 — 一个门店只能属于一个店铺。"],
        tip: ["ขึ้นว่า \"ไม่มีสาขาว่างให้ผูก\" หรือหาสาขาไม่เจอ = สาขานั้นอยู่ร้านอื่นแล้ว ต้องไปเปิดร้านเดิมแล้วเอาสาขาออกก่อน", "\"No available branches\" or a branch is missing = it's already in another store. Open that store and remove it first.", "显示「没有可关联的门店」或找不到某门店 = 它已在其他店铺中，需先到原店铺移除。"],
      },
      {
        title: ["หมายเหตุ และ เปิดใช้งาน", "Note and Active", "备注与启用"],
        body: ["ช่องหมายเหตุใส่ข้อมูลเพิ่ม เช่น ชั้น/โซนในห้าง\nติ๊ก \"เปิดใช้งาน\" ไว้ตามปกติ — ถ้าจะพักร้านชั่วคราว เอาติ๊กออก การ์ดจะจางลงแต่ข้อมูลยังอยู่ครบ", "Use Note for extras such as the mall floor/zone.\nKeep \"Active\" ticked; untick it to pause the store — the card fades but nothing is lost.", "备注可填楼层/区域等信息。\n通常保持勾选「启用」；暂停店铺时取消勾选 — 卡片变淡但数据完整保留。"],
      },
      {
        target: "sys-stores-save",
        title: ["กดบันทึกเพื่อจบงาน", "Save to finish", "保存完成"],
        body: ["ปุ่ม \"บันทึก\" คือขั้นที่บันทึกจริง ร้านจะขึ้นในรายการทันที\nถ้าบันทึกไม่สำเร็จ จะมีกล่องสีแดงบอกสาเหตุอยู่บนสุดของฟอร์ม และฟอร์มยังเปิดค้างให้แก้ต่อ", "\"Save\" is the step that really saves; the store appears in the list right away.\nIf saving fails, a red box at the top of the form explains why and the form stays open.", "「保存」才会真正保存，店铺会立即出现在列表中。\n保存失败时，表单顶部会出现红框说明原因，表单保持打开。"],
        tip: ["ฝึกอยู่เฉย ๆ? กด \"ยกเลิก\" ข้างปุ่มบันทึก จะไม่มีอะไรถูกสร้าง", "Just practising? Press \"Cancel\" next to Save — nothing is created.", "只是练习？按保存旁的「取消」，不会创建任何内容。"],
      },
      {
        title: ["แก้ไข / ลบร้าน", "Edit / delete a store", "编辑 / 删除店铺"],
        body: ["รูปดินสอบนการ์ด = แก้ร้าน (ย้ายสาขาเข้า-ออก เปลี่ยนประเภท) · ถังขยะ = ลบร้าน ระบบถามยืนยันก่อน\nลบร้านแล้ว สาขาในร้านจะถูกปลดออกเท่านั้น ไม่ถูกลบ", "Pencil on the card = edit (move branches in/out, change type) · Bin = delete, with a confirmation.\nDeleting a store only detaches its branches — they are not deleted.", "卡片铅笔 = 编辑（调整门店、改类型）· 垃圾桶 = 删除，会先确认。\n删除店铺只会解除门店关联，门店不会被删除。"],
        tip: ["ลบร้านแล้วกู้คืนไม่ได้ ถ้าแค่ไม่ใช้ชั่วคราวให้ปิดใช้งานแทน", "A deleted store can't be restored — deactivate it if it's only temporary.", "删除后无法恢复 — 暂时不用请改为停用。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["สรุป: สร้างร้าน → ชื่อ/รหัส → ประเภท/แบรนด์หลัก → เลือกสาขา → บันทึก\nแบรนด์ที่แต่ละสาขาขายได้ ตั้งแยกในหน้าข้อมูลสาขา", "Recap: Create → name/code → type/main brand → pick branches → Save.\nWhich brands each branch sells is set separately on the branch page.", "小结：创建 → 名称/编号 → 类型/主品牌 → 选门店 → 保存。\n各门店可售品牌在门店资料页另行设置。"],
      },
    ],
  },

  // ───────────────────────── แบนเนอร์จอลูกค้า ─────────────────────────
  {
    id: "sys-display-banners",
    group: "promo",
    title: ["แบนเนอร์จอลูกค้า", "Customer display banners", "客显横幅"],
    summary: ["อัปโหลดรูป/วิดีโอที่หมุนบนจอลูกค้าตอนว่าง จัดกรอบ ตั้งเวลา เรียงลำดับ รายแบรนด์", "Upload images/videos that rotate on the idle customer display — framing, timing and order per brand", "上传客显空闲时轮播的图片/视频，按品牌设置画面、时长与顺序"],
    pages: ["/admin/display"],
    start: "/admin/display",
    minutes: 3,
    perm: "display.manage",
    steps: [
      {
        title: ["จอลูกค้าตอนว่าง", "Idle customer screen", "空闲客显屏"],
        body: ["เมื่อยังไม่มีสินค้าในตะกร้า จอฝั่งลูกค้าจะเลื่อนแบนเนอร์วนไปเรื่อย ๆ เหมือนป้ายโฆษณา\nตั้งแยกได้ทีละแบรนด์ หน้าร้านแบรนด์ไหนก็โชว์แบนเนอร์ของแบรนด์นั้น", "While the cart is empty, the customer-facing screen rotates banners like a digital signboard.\nSet them per brand — each store shows its own brand's banners.", "购物车为空时，顾客屏会像广告牌一样轮播横幅。\n按品牌分别设置，各门店显示自己品牌的横幅。"],
      },
      {
        target: "sys-display-brand",
        title: ["เลือกแบรนด์", "Pick a brand", "选择品牌"],
        body: ["เลือกแบรนด์ที่จะจัดการก่อน รายการด้านล่างจะเปลี่ยนเป็นแบนเนอร์ของแบรนด์นั้น", "Choose the brand first; the list below switches to that brand's banners.", "先选择要管理的品牌，下方列表会切换为该品牌的横幅。"],
      },
      {
        target: "sys-display-upload",
        title: ["อัปโหลดรูปหรือวิดีโอ", "Upload image or video", "上传图片或视频"],
        body: ["รับรูปทุกชนิด และวิดีโอ MP4/WebM ขนาดไม่เกิน 30MB\nไฟล์ใหม่จะต่อท้ายรายการ ตั้งค่าเริ่มเป็นเต็มกรอบ เลื่อนทุก 6 วินาที และเปิดใช้งานทันที", "Any image, or MP4/WebM video up to 30MB.\nNew files go to the end, default to Fill, 6 seconds, and are active immediately.", "支持各类图片及 MP4/WebM 视频，最大 30MB。\n新文件排在末尾，默认填满、6 秒切换，并立即启用。"],
        tip: ["ใช้ภาพแนวนอนสัดส่วน 16:9 จะพอดีจอที่สุด", "Landscape 16:9 images fit the screen best.", "横版 16:9 图片最适合屏幕。"],
      },
      {
        target: "sys-display-card",
        title: ["พรีวิวเหมือนจอจริง", "Real-screen preview", "真实屏幕预览"],
        body: ["กรอบดำ 16:9 คือหน้าตาบนจอลูกค้าจริง มุมซ้ายบอกว่าเป็นรูปหรือวิดีโอ และลำดับที่ (#1, #2 …)\nการ์ดที่จางลง = ปิดอยู่ ไม่แสดงบนจอ", "The black 16:9 frame shows exactly how it looks on screen; the corner tag shows image/video and its order (#1, #2…).\nA faded card = turned off, not shown.", "黑色 16:9 框即顾客屏的真实效果，角标显示图片/视频及顺序（#1、#2…）。\n变淡的卡片 = 已关闭，不显示。"],
      },
      {
        target: "sys-display-fit",
        title: ["เต็มกรอบ หรือ พอดี", "Fill or Fit", "填满或适应"],
        body: ["เต็มกรอบ = ภาพเต็มจอ ขอบที่เกินจะถูกตัด · พอดี = เห็นทั้งภาพ แต่อาจมีขอบดำ\nทุกการเปลี่ยนแปลงบันทึกทันที ไม่ต้องกดบันทึก", "Fill = covers the screen, overflow is cropped · Fit = whole image visible, may show black bars.\nEvery change saves instantly — no Save button.", "填满 = 铺满屏幕，超出部分裁切 · 适应 = 显示完整图片，可能有黑边。\n每次修改即时保存，无需点保存。"],
      },
      {
        target: "sys-display-position",
        title: ["เลื่อนจุดที่จะโชว์", "Adjust the focus", "调整显示位置"],
        body: ["เฉพาะโหมดเต็มกรอบ: ลากแถบแนวนอน/แนวตั้ง (0–100%) เพื่อเลือกว่าส่วนไหนของภาพอยู่กลางจอ เช่น ให้หน้าสินค้าไม่โดนตัด", "Fill mode only: drag the horizontal/vertical sliders (0–100%) to choose which part stays in view, e.g. keep the product from being cropped.", "仅限填满模式：拖动水平/垂直滑块（0–100%）选择画面焦点，例如避免商品被裁掉。"],
      },
      {
        target: "sys-display-duration",
        title: ["เวลาต่อภาพ", "Time per slide", "每张时长"],
        body: ["ตั้งได้ 2–60 วินาทีต่อรูป · วิดีโอจะเล่นจนจบคลิปเสมอ", "2–60 seconds per image · videos always play to the end.", "每张图片 2–60 秒 · 视频始终播放完整。"],
      },
      {
        target: "sys-display-actions",
        title: ["เรียงลำดับ เปิด/ปิด ลบ", "Order, on/off, delete", "排序、开关、删除"],
        body: ["ลูกศรขึ้น/ลง = สลับลำดับการแสดง · ปุ่มพาวเวอร์ = เปิด/ปิดชั่วคราวโดยไม่ลบ · ถังขยะ = ลบถาวร", "Up/down arrows = reorder · power button = turn on/off without deleting · bin = delete permanently.", "上/下箭头 = 调整顺序 · 电源键 = 临时开关而不删除 · 垃圾桶 = 永久删除。"],
        tip: ["แบนเนอร์โปรที่หมดช่วงแล้ว กดปิดไว้ก่อนดีกว่าลบ จะได้เปิดใช้ซ้ำได้", "For an ended promo, switch it off rather than delete — you can reuse it later.", "促销结束的横幅建议先关闭而非删除，方便日后复用。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["จอลูกค้าจะดึงแบนเนอร์ชุดใหม่ไปแสดงเอง ลองเปิดหน้าจอลูกค้าที่หน้าร้านเพื่อดูผลจริง", "Customer displays pick up the new banners automatically — open one at the store to check.", "顾客屏会自动加载新横幅 — 可在门店打开客显确认效果。"],
      },
    ],
  },

  // ───────────────────────── PIN พนักงาน ─────────────────────────
  {
    id: "sys-pins",
    group: "team",
    title: ["ดู/ตั้ง PIN พนักงาน", "View / set staff PINs", "查看/设置员工 PIN"],
    summary: ["ดูรหัส PIN ล็อกอินหน้าขายแยกตามสาขา และตั้ง PIN ใหม่ให้พนักงาน", "View POS login PINs by branch and set a new PIN for staff", "按门店查看 POS 登录 PIN 并为员工设置新 PIN"],
    pages: ["/admin/pins"],
    start: "/admin/pins",
    minutes: 3,
    perm: "admin.employee_manage",
    steps: [
      {
        title: ["PIN คืออะไร", "What the PIN is", "什么是 PIN"],
        body: ["PIN คือรหัสตัวเลข 4–6 หลัก ที่พนักงานใช้คู่กับรหัสพนักงานเพื่อเข้าหน้าขาย\nหน้านี้ใช้ตอนพนักงานลืม PIN หรือมีคนใหม่ที่ต้องตั้งให้", "A PIN is a 4–6 digit code staff use with their employee code to enter the POS.\nUse this page when someone forgets their PIN or a new hire needs one.", "PIN 是 4–6 位数字，员工配合员工编号登录收银。\n员工忘记 PIN 或新员工需要设置时使用此页。"],
        tip: ["ต้องมีสิทธิ์ \"จัดการพนักงาน\" และล็อกอินด้วยบัญชีกลาง (SSO) ระบบจึงแสดงข้อมูล PIN — ถ้าขึ้นกรอบเตือนให้ล็อกอิน SSO แปลว่ายังไม่ได้ใช้บัญชีกลาง", "You need \"Manage employees\" and a central (SSO) sign-in; a warning asking for SSO means you're not using the central account.", "需要「管理员工」权限并以中央账号（SSO）登录；若提示需 SSO 登录，说明未使用中央账号。"],
      },
      {
        target: "sys-pins-filter",
        title: ["เลือกสาขา", "Pick a branch", "选择门店"],
        body: ["ค่าเริ่มต้นคือ \"ทุกสาขา\" เลือกสาขาเพื่อกรองให้เหลือคนของสาขานั้น (นับทั้งสาขาหลักและสาขาที่คนนั้นเข้าถึงได้) ด้านขวาบอกจำนวนคนที่แสดง\nแสดงเฉพาะพนักงานที่ยังใช้งานอยู่ — คนที่ถูกปิดใช้งานจะไม่ขึ้น", "The default is \"All branches\"; pick one to list only its people (home branch or any branch they can access). The count is on the right.\nOnly active employees are shown — deactivated people don't appear.", "默认为「所有门店」；选择门店只显示该店人员（主门店或可访问门店）。右侧显示人数。\n只显示在职员工 — 已停用者不显示。"],
      },
      {
        target: "sys-pins-reveal",
        title: ["แสดง / ซ่อน PIN", "Show / hide PINs", "显示 / 隐藏 PIN"],
        body: ["ปกติ PIN ถูกปิดเป็น •••• กด \"แสดง PIN\" เพื่อดูตัวเลขจริง แล้วกด \"ซ่อน PIN\" เมื่อดูเสร็จ\nช่อง — แปลว่าคนนั้นยังไม่มี PIN", "PINs are masked as ••••. Click \"Show PIN\" to see them, then \"Hide PIN\" when done.\nA — means the person has no PIN yet.", "PIN 默认显示为 ••••。点「显示 PIN」查看，看完点「隐藏 PIN」。\n— 表示此人尚未设置 PIN。"],
        tip: ["อย่าเปิด PIN ค้างไว้บนจอที่คนอื่นเห็นได้ — ใครรู้ PIN ก็ขายในชื่อคนนั้นได้", "Don't leave PINs visible on a screen others can see — anyone who knows a PIN can sell as that person.", "不要让 PIN 显示在他人可见的屏幕上 — 知道 PIN 就能以此人名义销售。"],
      },
      {
        target: "sys-pins-table",
        title: ["รายชื่อ", "The list", "名单"],
        body: ["แต่ละแถวมีชื่อเล่น/ชื่อ รหัสพนักงาน บทบาท สาขาหลัก และ PIN\nรหัสพนักงานในคอลัมน์ที่ 2 คือรหัสที่พนักงานต้องพิมพ์คู่กับ PIN ตอนเข้าหน้าขาย", "Each row shows nickname/name, employee code, role, home branch and PIN.\nThe employee code (2nd column) is what staff type together with the PIN at the POS.", "每行显示昵称/姓名、员工编号、角色、主门店和 PIN。\n第 2 列的员工编号即员工登录收银时与 PIN 一起输入的编号。"],
      },
      {
        target: "sys-pins-set",
        action: "click",
        title: ["เปิดหน้าต่างตั้ง PIN", "Open Set PIN", "打开设置 PIN"],
        body: ["กด \"ตั้ง PIN\" ที่แถวของคนนั้น หน้าต่างเล็กจะเปิดขึ้นพร้อมชื่อคนในหัวหน้าต่าง — ตรวจชื่อให้ถูกคนก่อนพิมพ์", "Click \"Set PIN\" on that person's row. A small window opens with their name in the title — check it's the right person.", "点该员工行的「设置 PIN」，弹窗标题会显示其姓名 — 先确认是否为正确的人。"],
      },
      {
        target: "sys-pins-modal",
        action: "input",
        expect: { pattern: "^\\d{4,6}$", example: "2580" },
        title: ["ฝึกพิมพ์ PIN ใหม่", "Practise typing a new PIN", "练习输入新 PIN"],
        body: ["พิมพ์ตัวเลข 4–6 หลัก ช่องนี้รับเฉพาะตัวเลข (ตัวอักษรจะถูกตัดทิ้งเอง) และยาวได้ไม่เกิน 6 หลัก\nใต้ช่องบอกรหัสพนักงานที่ต้องใช้คู่กับ PIN นี้", "Type 4–6 digits. The field accepts digits only (letters are stripped) and at most 6.\nBelow it you'll see the employee code that goes with this PIN.", "输入 4–6 位数字。只接受数字（字母会被去掉），最多 6 位。\n下方显示配合此 PIN 使用的员工编号。"],
        tip: ["หลีกเลี่ยง PIN ที่เดาง่าย เช่น 1234 0000 หรือวันเกิด · ถ้าแค่ฝึก กด \"ยกเลิก\" — ยังไม่มีอะไรเปลี่ยน", "Avoid guessable PINs like 1234, 0000 or birthdays · if you're only practising, press \"Cancel\" — nothing changes.", "避免 1234、0000 或生日等易猜 PIN · 仅练习时按「取消」— 不会改变任何内容。"],
      },
      {
        target: "sys-pins-modal",
        title: ["\"บันทึก PIN\" คือขั้นที่เปลี่ยนจริง", "\"Save PIN\" is what really changes it", "「保存 PIN」才会真正更改"],
        body: ["กด \"บันทึก PIN\" ที่ท้ายหน้าต่าง: PIN ใหม่ใช้ได้ทันที และ PIN เดิมของคนนั้นใช้ไม่ได้อีก ระบบขึ้นข้อความ \"ตั้ง PIN ของ … แล้ว\" และโหลดรายชื่อใหม่\nถ้าใส่ไม่ครบ 4 หลัก ระบบเตือน \"PIN ต้องเป็นตัวเลข 4-6 หลัก\" และไม่บันทึก", "Press \"Save PIN\" at the bottom: the new PIN works immediately and the old one stops working. You'll see \"Set PIN for …\" and the list reloads.\nFewer than 4 digits shows \"PIN must be 4-6 digits\" and nothing is saved.", "点窗口底部「保存 PIN」：新 PIN 立即生效，旧 PIN 失效，并提示「已为 … 设置 PIN」后刷新名单。\n不足 4 位会提示「PIN 必须为 4-6 位数字」且不保存。"],
      },
      {
        title: ["เคสที่เจอบ่อย", "Common cases", "常见情况"],
        body: ["• พนักงานลืม PIN → ตั้งใหม่ได้เลย ไม่ต้องรู้ PIN เดิม แล้วบอกให้เจ้าตัวรู้คนเดียว\n• หาชื่อไม่เจอ → เปลี่ยนตัวกรองเป็น \"ทุกสาขา\" ถ้ายังไม่เจอ คนนั้นอาจถูกปิดใช้งาน\n• สงสัยว่า PIN รั่ว → ตั้ง PIN ใหม่ทันที PIN เดิมจะใช้ไม่ได้", "• Forgot PIN → just set a new one (no need for the old one) and tell only that person.\n• Can't find someone → switch to \"All branches\"; if still missing they may be deactivated.\n• PIN may have leaked → set a new one now; the old one stops working.", "• 忘记 PIN → 直接设新 PIN（无需旧 PIN），只告诉本人。\n• 找不到人 → 切换为「所有门店」；仍找不到可能已停用。\n• PIN 可能泄露 → 立即设新 PIN，旧 PIN 失效。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["PIN แต่ละคนควรรู้เฉพาะเจ้าตัว เพราะทุกบิลจะบันทึกว่าใครเป็นคนขาย", "Each PIN should be known only to its owner — every bill records who made the sale.", "每个 PIN 只应本人知道 — 每张单据都会记录销售人。"],
      },
    ],
  },

  // ───────────────────────── ตารางสิทธิ์ตามบทบาท ─────────────────────────
  {
    id: "sys-role-matrix",
    group: "team",
    title: ["อ่านตารางสิทธิ์ตามบทบาท", "Read the role permission matrix", "查看角色权限表"],
    summary: ["ดูว่าแต่ละบทบาท (พนักงาน → เจ้าของ) ทำอะไรได้ ต้องขออนุมัติ หรือทำไม่ได้", "See what each role (staff → owner) can do, needs approval for, or can't do", "查看各角色（员工 → 老板）可做、需审批或不可做的操作"],
    pages: ["/admin/users"],
    start: "/admin/users",
    minutes: 4,
    perm: "admin.employee_manage",
    steps: [
      {
        title: ["สิทธิ์เริ่มจากบทบาท", "Permissions start from the role", "权限从角色开始"],
        body: ["ทุกคนมีบทบาท: พนักงานขาย · หัวหน้ากะ · ผู้จัดการร้าน · แอดมินแบรนด์ · สำนักงานใหญ่ · ผู้ตรวจสอบ · เจ้าของกิจการ\nบทบาทกำหนดสิทธิ์พื้นฐานไว้ล่วงหน้า หน้านี้ช่วยดูว่าแต่ละบทบาทได้อะไรบ้าง ก่อนเลือกบทบาทให้คน", "Everyone has a role: Staff · Supervisor · Store Manager · Brand Admin · HQ · Auditor · Owner.\nThe role presets the basic permissions; this page shows what each role gets before you assign one.", "每个人都有角色：店员 · 主管 · 店长 · 品牌管理员 · 总部 · 审计 · 企业主。\n角色预设基本权限；分配前可在此查看各角色的权限。"],
      },
      {
        target: "sys-users-people",
        title: ["รายชื่อและบทบาท", "People and roles", "人员与角色"],
        body: ["ตารางแสดงรหัส ชื่อ บทบาท ขอบเขตข้อมูล จำนวนสาขา/แบรนด์ ส่วนลดสูงสุด และสถานะของแต่ละคน", "The table lists code, name, role, data scope, branch/brand counts, max discount and status for each person.", "表格列出每人的编号、姓名、角色、数据范围、门店/品牌数、最大折扣和状态。"],
        tip: ["การให้สิทธิ์รายคนจริง (ที่ใช้กับบัญชี SSO) ทำที่หน้า \"สิทธิ์การใช้งาน\" — ดูคู่มือ \"ให้สิทธิ์พนักงานรายคน\"", "Real per-person grants (for SSO accounts) are done on the \"Permissions\" page — see \"Grant permissions per person\".", "真正的个人授权（SSO 账号）在「使用权限」页完成 — 见「按人授权」指南。"],
      },
      {
        target: "sys-users-people",
        title: ["ขอบเขตข้อมูล และส่วนลดรายคน", "Data scope and per-person discount", "数据范围与个人折扣"],
        body: ["ขอบเขตข้อมูล: own = เห็นเฉพาะของตัวเอง · branch = ทั้งสาขา · brand = ทั้งแบรนด์ · company = ทั้งบริษัท\nคอลัมน์ \"ส่วนลดสูงสุด\" เป็นค่ารายคน — ถ้าตั้งไว้ จะใช้ค่านี้แทนเพดานของบทบาท", "Data scope: own = only own records · branch = whole branch · brand = whole brand · company = whole company.\n\"Max discount\" is per person — when set, it replaces the role's ceiling.", "数据范围：own = 仅本人 · branch = 整个门店 · brand = 整个品牌 · company = 全公司。\n「最大折扣」为个人值 — 设置后取代角色上限。"],
      },
      {
        target: "sys-users-tabs",
        action: "click",
        title: ["เปิดตารางสิทธิ์", "Open the matrix", "打开权限表"],
        body: ["กดแท็บ \"สิทธิ์\" ด้านบนเพื่อสลับไปดูตาราง ฟังก์ชัน × บทบาท", "Click the \"Permissions\" tab at the top to switch to the function × role matrix.", "点顶部「权限」标签，切换到 功能 × 角色 矩阵。"],
      },
      {
        target: "sys-users-matrix",
        title: ["อ่านสัญลักษณ์", "Read the symbols", "读懂符号"],
        body: ["✓ = ทำได้เลย · A = ทำได้แต่ต้องขออนุมัติ · — = ไม่มีสิทธิ์\nแต่ละแถวคือฟังก์ชัน (ชื่อไทย + รหัสสิทธิ์ตัวเล็กด้านล่าง) แต่ละคอลัมน์คือบทบาท", "✓ = allowed · A = allowed with approval · — = not allowed.\nEach row is a function (name + small permission key below); each column is a role.", "✓ = 可直接操作 · A = 需审批 · — = 无权限。\n每行是功能（名称 + 下方小字权限键），每列是角色。"],
      },
      {
        target: "sys-users-matrix",
        title: ["เพดานส่วนลดตามบทบาท", "Discount ceiling by role", "按角色的折扣上限"],
        body: ["แถว \"ให้ส่วนลด\" (pos.discount) มีตัวเลข % ต่อท้ายเครื่องหมายถูก: พนักงานขาย 5% · หัวหน้ากะ 10% · ผู้จัดการร้าน 20% · สำนักงานใหญ่/เจ้าของ 100%\nเกินเพดานของตัวเอง ต้องให้คนที่สิทธิ์สูงกว่าอนุมัติ", "The \"Give discount\" row (pos.discount) shows a % after the tick: Staff 5% · Supervisor 10% · Store Manager 20% · HQ/Owner 100%.\nAbove your own ceiling, someone higher must approve.", "「折扣」行（pos.discount）在勾号后显示 %：店员 5% · 主管 10% · 店长 20% · 总部/企业主 100%。\n超过自己的上限需由更高权限者审批。"],
        tip: ["สิทธิ์ถูกบังคับจริงที่ฐานข้อมูล (RLS) ไม่ใช่แค่ซ่อนปุ่ม", "Permissions are enforced in the database (RLS), not just by hiding buttons.", "权限在数据库（RLS）层面强制执行，并非仅隐藏按钮。"],
      },
      {
        target: "sys-users-matrix",
        title: ["ตัวอย่างอ่านจริง: ยกเลิกบิล / แก้ราคา", "Real examples: void / price override", "实例：作废 / 改价"],
        body: ["แถว \"ยกเลิกบิล\" (pos.void): พนักงานขาย = A (ต้องให้หัวหน้าอนุมัติ) · หัวหน้ากะ ผู้จัดการร้าน สำนักงานใหญ่ เจ้าของ = ✓ · แอดมินแบรนด์/ผู้ตรวจสอบ = —\nแถว \"แก้ราคา\" (pos.price_override): พนักงานขาย = — · หัวหน้ากะ = A · ผู้จัดการร้าน สำนักงานใหญ่ เจ้าของ = ✓", "\"Void bill\" (pos.void): Staff = A (needs a supervisor) · Supervisor, Store Manager, HQ, Owner = ✓ · Brand Admin/Auditor = —.\n\"Override price\" (pos.price_override): Staff = — · Supervisor = A · Store Manager, HQ, Owner = ✓.", "「作废单据」行（pos.void）：店员 = A（需主管审批）· 主管、店长、总部、企业主 = ✓ · 品牌管理员/审计 = —。\n「改价」行（pos.price_override）：店员 = — · 主管 = A · 店长、总部、企业主 = ✓。"],
      },
      {
        target: "sys-users-matrix",
        title: ["สำนักงานใหญ่ เจ้าของ ผู้ตรวจสอบ", "HQ, Owner, Auditor", "总部、企业主、审计"],
        body: ["สำนักงานใหญ่ = ได้ทุกอย่าง ยกเว้น \"ดูการเงิน / รับชำระ\" ที่สงวนให้เจ้าของกิจการ (หรือคนที่ได้สิทธิ์นี้รายคน)\nเจ้าของกิจการ = ทุกอย่าง · ผู้ตรวจสอบ = ดูรายงาน/ประวัติได้ แต่ขายหรือแก้ข้อมูลไม่ได้", "HQ = everything except \"View finance\", which is reserved for the Owner (or people granted it individually).\nOwner = everything · Auditor = can view reports/history but can't sell or edit.", "总部 = 除「查看财务」外全部权限（财务仅企业主或单独授权者可见）。\n企业主 = 全部 · 审计 = 可查看报表/历史，但不能销售或修改。"],
      },
      {
        title: ["สิทธิ์รายคนทับบทบาทเสมอ", "Per-person settings override the role", "个人设置始终覆盖角色"],
        body: ["ตารางนี้คือค่าตั้งต้นของบทบาท ถ้าผู้ดูแลตั้งสิทธิ์รายคน (อนุญาต / ห้าม / ต้องอนุมัติ) ค่ารายคนชนะเสมอ\nดังนั้นถ้าพนักงานทำได้ไม่ตรงกับตารางนี้ ให้ตรวจสิทธิ์รายคนของเขาก่อน", "This matrix is the role default. If an admin sets a per-person rule (allow / deny / approval), the personal rule always wins.\nSo if someone can do more or less than this table says, check their personal grants first.", "此表为角色默认值。若管理员设置了个人规则（允许 / 禁止 / 需审批），个人规则始终优先。\n因此员工权限与此表不符时，先检查其个人授权。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["เลือกบทบาทที่ใกล้งานที่สุดก่อน แล้วค่อยปรับรายข้อเฉพาะที่ต่าง จะดูแลง่ายที่สุด", "Pick the role closest to the job, then adjust only the items that differ — easiest to maintain.", "先选最接近工作内容的角色，再仅调整不同之处 — 最易维护。"],
      },
    ],
  },

  // ───────────────────────── ความเคลื่อนไหวสต๊อก ─────────────────────────
  {
    id: "sys-movement",
    group: "stock",
    title: ["ดูความเคลื่อนไหวสต๊อก", "Stock movement log", "库存变动记录"],
    summary: ["ไล่ดูทุกการขาย คืน โอน นับ ปรับ และรับเข้า ว่าใครทำ เมื่อไร เอกสารอะไร — กรอง ค้นหา ส่งออก", "Trace every sale, return, transfer, count, adjustment and receipt — who, when, which document; filter, search, export", "追踪每笔销售、退货、调拨、盘点、调整和入库 — 谁、何时、哪张单据；可筛选、搜索、导出"],
    pages: ["/admin/movement"],
    start: "/admin/movement",
    minutes: 2,
    perm: "inventory.view",
    steps: [
      {
        title: ["ของหายไปไหน?", "Where did the stock go?", "库存去哪了？"],
        body: ["หน้านี้เป็นบันทึกเหตุการณ์ที่เกิดกับสินค้า เรียงจากล่าสุด ใช้ตอบคำถามเช่น \"ของชิ้นนี้ออกไปตอนไหน ใครทำ\"\nเห็นเฉพาะสาขาที่ตัวเองมีสิทธิ์", "This page logs events that touched stock, newest first — answers \"when did this leave, and who did it?\"\nYou only see branches you have access to.", "此页记录影响库存的事件，最新在前 — 回答「这件货什么时候出去、谁操作的」。\n只显示你有权限的门店。"],
      },
      {
        target: "sys-move-scope",
        title: ["สต๊อก หรือ ทั้งหมด", "Stock or all", "库存或全部"],
        body: ["\"สต๊อก\" = เฉพาะเหตุการณ์ที่ทำให้ยอดเปลี่ยน (ขาย ยกเลิกบิล คืนเงิน เปลี่ยนสินค้า โอน นับ ปรับ รับเข้า)\n\"ทั้งหมด\" = รวมเปิด/ปิดกะ และการเข้าระบบด้วย", "\"Stock\" = only events that change quantities (sale, void, refund, exchange, transfer, count, adjustment, receipt).\n\"All\" adds shift open/close and logins.", "「库存」= 仅改变数量的事件（销售、作废、退款、换货、调拨、盘点、调整、入库）。\n「全部」= 另含开/关班和登录。"],
      },
      {
        target: "sys-move-range",
        title: ["ช่วงเวลา", "Time range", "时间范围"],
        body: ["วันนี้ · 7 วัน · 30 วัน · ทั้งหมด — เริ่มต้นที่ 7 วัน", "Today · 7 days · 30 days · All — defaults to 7 days.", "今天 · 7 天 · 30 天 · 全部 — 默认 7 天。"],
      },
      {
        target: "sys-move-search",
        action: "input",
        expect: { minLength: 3, example: "void" },
        title: ["ฝึกค้นหา", "Practise searching", "练习搜索"],
        body: ["ช่องค้นหาหาได้จาก 3 อย่าง: เลขเอกสาร · ชื่อพนักงาน · รหัสชนิดเหตุการณ์ภาษาอังกฤษ (เช่น void = ยกเลิกบิล, refund = คืนเงิน, transfer = โอน, adjustment = ปรับสต๊อก)\nลองพิมพ์ void เพื่อดูเฉพาะบิลที่ถูกยกเลิกในช่วงที่เลือก", "Search matches 3 things: document number · staff name · the English event code (e.g. void, refund, transfer, adjustment).\nTry typing void to see only voided bills in the selected range.", "搜索可匹配 3 项：单号 · 员工姓名 · 英文事件代码（如 void 作废、refund 退款、transfer 调拨、adjustment 调整）。\n试输入 void，只看所选期间内被作废的单据。"],
        tip: ["หาไม่เจอ? ตรวจว่าช่วงเวลากว้างพอ และเลือก \"สต๊อก\" หรือ \"ทั้งหมด\" ถูกต้อง — การค้นหาดูเฉพาะรายการในช่วงและขอบเขตที่เลือก", "Nothing found? Widen the range and check \"Stock\" vs \"All\" — search only looks inside the selected range and scope.", "找不到？请放宽时间范围并确认「库存/全部」— 搜索只在所选范围内进行。"],
      },
      {
        target: "sys-move-table",
        title: ["กดแถวเพื่อดูที่มา", "Click a row for details", "点击行查看详情"],
        body: ["แต่ละแถวบอกเวลา ชนิด (ป้ายสี) เอกสารอ้างอิง สาขา พนักงาน และจำนวนเงิน\nกดแถวเพื่อกางรายละเอียดข้อมูลที่บันทึก และบอกว่าทำตอนออฟไลน์หรือไม่", "Each row shows time, type (colour tag), reference, branch, staff and amount.\nClick to expand the recorded details, including whether it was done offline.", "每行显示时间、类型（彩色标签）、参考单号、门店、员工和金额。\n点击展开记录详情，包括是否离线操作。"],
        tip: ["ตารางแสดงสูงสุด 500 แถว ถ้ายาวกว่านั้นให้ย่อช่วงเวลาหรือค้นหาให้แคบลง", "Up to 500 rows are shown — narrow the range or search if there are more.", "最多显示 500 行，数据更多时请缩小时间范围或搜索。"],
      },
      {
        target: "views-menu",
        title: ["บันทึกมุมมอง", "Save a view", "保存视图"],
        body: ["ตั้งตัวกรองที่ใช้บ่อยแล้วบันทึกเป็นมุมมอง ครั้งหน้ากดเรียกกลับได้ทันที", "Save the filters you use often as a view and recall them in one click.", "将常用筛选保存为视图，下次一键调用。"],
      },
      {
        target: "sys-move-export",
        title: ["ส่งออก CSV / PDF", "Export CSV / PDF", "导出 CSV / PDF"],
        body: ["ส่งออกรายการที่กรองอยู่เป็น CSV (เปิดใน Excel) หรือ PDF สำหรับแนบรายงาน", "Export the filtered rows as CSV (opens in Excel) or PDF for reports.", "将筛选结果导出为 CSV（可用 Excel 打开）或 PDF 附于报告。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ถ้าต้องตามรอยรายเครื่อง ใช้หน้าตามรอย SN · ถ้าต้องดูยอดก่อน/หลังทุกการเปลี่ยน ใช้สมุดสต๊อก", "To trace a single unit use Serial tracking; for before/after quantities use the Stock ledger.", "追踪单台设备请用 SN 追踪；查看每次变动前后数量请用库存台账。"],
      },
    ],
  },

  // ───────────────────────── OneWarehouse: จับคู่สินค้า ─────────────────────────
  {
    id: "sys-ow-match",
    group: "system",
    title: ["คลังกลาง: เทียบสต๊อก/ราคากับ JST", "OneWarehouse: compare stock & price", "中央仓：对比库存与价格"],
    summary: ["ดูการเชื่อมต่อ จับคู่สินค้าเรากับ OneWarehouse ด้วย SKU เทียบยอดสต๊อกและราคาสด และตรวจ SKU รายตัว", "Check the connection, match our products to OneWarehouse by SKU, compare live stock/price, look up single SKUs", "查看连接状态，按 SKU 匹配商品，对比实时库存与价格，逐个查询 SKU"],
    pages: ["/admin/onewarehouse"],
    start: "/admin/onewarehouse",
    minutes: 3,
    perm: "integration.manage",
    steps: [
      {
        title: ["คลังกลางคืออะไร", "What OneWarehouse is", "什么是中央仓"],
        body: ["OneWarehouse (OW) คือระบบคลังกลางที่ต่อกับ JST ซึ่งเป็นตัวจริงของสต๊อกบริษัท\nหน้านี้เอาสินค้าของ POS มาเทียบกับ OW ด้วย SKU เพื่อดูว่ายอดและราคาตรงกันไหม", "OneWarehouse (OW) is the central warehouse system linked to JST, the company's stock master.\nThis page compares POS products with OW by SKU to check stock and price agree.", "OneWarehouse（OW）是连接 JST 的中央仓系统，JST 是公司库存的主数据。\n此页按 SKU 对比 POS 商品与 OW，检查库存和价格是否一致。"],
        tip: ["หน้านี้อ่านข้อมูลสดจากระบบจริง ใช้ตรวจเทียบเท่านั้น — การจับคู่หน้านี้ไม่แก้สต๊อก POS", "This page reads live production data for checking only — matching here doesn't change POS stock.", "此页读取真实系统数据，仅用于核对 — 此处匹配不会修改 POS 库存。"],
      },
      {
        target: "sys-ow-status",
        title: ["สถานะการเชื่อมต่อ", "Connection status", "连接状态"],
        body: ["จุดเขียว \"เชื่อมต่อแล้ว (สด)\" = พร้อมใช้ · \"ยังไม่เชื่อม\" = เซิร์ฟเวอร์ยังไม่ได้ตั้งคีย์ OneWarehouse ต้องให้ผู้ดูแลระบบตั้งค่าก่อน", "Green \"Connected (live)\" = ready · \"Not connected\" = the server has no OneWarehouse key yet; ask the system admin.", "绿色「已连接」= 可用 · 「未连接」= 服务器尚未配置 OneWarehouse 密钥，需系统管理员设置。"],
      },
      {
        target: "sys-ow-tabs",
        title: ["แท็บงานของคลังกลาง", "OneWarehouse tabs", "中央仓标签页"],
        body: ["จับคู่สินค้า · ส่งบิลขาย · ตรวจความตรงกัน · ผูกสาขา · พนักงานขาย JST · ตรวจ SKU รายตัว · ข้อมูลต้นทาง · ซิงก์อัตโนมัติ\nเลขสีส้มบนแท็บจับคู่สินค้า = จำนวนรายการที่ยอดไม่ตรง", "Matching · Sales to OW · Reconciliation · Branch links · JST salespeople · SKU lookup · Source data · Auto sync.\nThe orange number on Matching = rows whose qty differs.", "匹配 · 销售推送 · 核对 · 门店绑定 · JST 销售员 · SKU 查询 · 源数据 · 自动同步。\n「匹配」上的橙色数字 = 数量不符的行数。"],
      },
      {
        target: "sys-ow-kpis",
        title: ["สรุปการจับคู่", "Matching summary", "匹配汇总"],
        body: ["สินค้าของเรา · จับคู่ใน OW · ยังไม่พบใน OW · ยอดไม่ตรง\n\"ยังไม่พบ\" มักแปลว่า SKU ในระบบเราสะกดไม่ตรงกับ OW หรือยังไม่ได้สร้างที่ OW", "Our products · matched in OW · not in OW · qty differs.\n\"Not in OW\" usually means the SKU is spelled differently or not created in OW yet.", "我方商品 · OW 已匹配 · OW 未找到 · 数量不符。\n「未找到」通常是 SKU 拼写不一致或尚未在 OW 建立。"],
      },
      {
        target: "sys-ow-toolbar",
        action: "input",
        expect: { minLength: 2, example: "Dreame" },
        title: ["ค้นหา กรอง เลือกคลัง", "Search, filter, warehouse", "搜索、筛选、选仓"],
        body: ["ค้นชื่อ/SKU · กรอง ทั้งหมด / จับคู่ได้ / ยังไม่พบ · เลือกคลัง OW ที่จะเทียบ\nคลังต้องผูกกับสาขา POS ก่อน จึงเทียบยอดของเราได้ ไม่งั้นจะขึ้นเตือน \"คลังนี้ยังไม่ผูกสาขา\"", "Search name/SKU · filter All / Matched / Not in OW · choose the OW warehouse.\nThe warehouse must be mapped to a POS branch to compare our qty, otherwise a \"not mapped\" warning shows.", "搜索名称/SKU · 筛选 全部/已匹配/未找到 · 选择要对比的 OW 仓库。\n仓库须先绑定 POS 门店才能对比我方数量，否则会提示「未映射」。"],
        tip: ["ฝึกพิมพ์ชื่อแบรนด์หรือ SKU ในช่องค้นหา ตารางจะกรองทันที — การค้นหาไม่เปลี่ยนข้อมูลใด ๆ ลบคำค้นเพื่อดูทั้งหมดอีกครั้ง", "Practise by typing a brand or SKU in the search box — the table filters instantly; searching changes nothing. Clear it to see everything again.", "在搜索框输入品牌或 SKU 练习 — 表格即时筛选，搜索不会更改任何数据。清空即可查看全部。"],
      },
      {
        target: "sys-ow-sync",
        title: ["กดซิงค์", "Press Sync", "点击同步"],
        body: ["ดึงยอดสต๊อก OW ของทุก SKU และยืนยันว่ามีจริงใน OW (ตรวจทีละ SKU สูงสุด 120 ตัวต่อรอบ) ข้อความข้าง ๆ บอกความคืบหน้า รอตรวจ และอ่านไม่สำเร็จ", "Pulls OW stock for every SKU and confirms each really exists in OW (checked one by one, up to 120 per run). The text beside shows progress, unchecked and failed counts.", "拉取所有 SKU 的 OW 库存并逐个确认其在 OW 中存在（每轮最多 120 个），旁边显示进度、待检查和失败数。"],
        tip: ["ระบบเปิดหน้ามาจะซิงค์ให้เองอยู่แล้ว กดซ้ำเมื่อเปลี่ยนคลังหรืออยากได้ตัวเลขล่าสุด", "It syncs automatically on open; press again after switching warehouse or for fresh numbers.", "打开页面会自动同步；切换仓库或需要最新数据时再点一次。"],
      },
      {
        target: "sys-ow-table",
        title: ["อ่านตารางเทียบ", "Read the comparison", "查看对比表"],
        body: ["สต๊อกเรา vs สต๊อก OW (สด) · ราคาเรา vs ราคา OW · สถานะ: ตรง / ต่างกัน / ไม่พบจริง / ยังไม่ผูกคลัง\nตัวเลขสีส้มคือยอด OW ที่ไม่เท่ายอดเรา", "Our qty vs OW live qty · our price vs OW price · status: In sync / Differs / Not found / Not mapped.\nOrange numbers = OW qty different from ours.", "我方库存 vs OW 实时库存 · 我方价 vs OW 价 · 状态：一致/不符/未找到/未映射。\n橙色数字 = OW 数量与我方不同。"],
      },
      {
        target: "sys-ow-catalog-link",
        title: ["สินค้าขาดใน POS?", "Missing in POS?", "POS 缺商品？"],
        body: ["ถ้า OW มีสินค้าที่ POS ยังไม่มี ให้ไปที่ \"นำเข้าแคตตาล็อก\" เพื่อดึงเข้ามาอย่างปลอดภัย · ถ้าอยากเช็กเร็ว ๆ ทีละตัว ใช้แท็บ \"ตรวจ SKU รายตัว\" วาง SKU หลายตัวแล้วกดดึงจาก JST", "If OW has products POS lacks, use \"Catalog import\" to bring them in safely · for a quick check, the \"SKU lookup\" tab takes several SKUs and pulls them from JST.", "若 OW 有 POS 没有的商品，请用「目录导入」安全导入 · 想快速查询可用「SKU 查询」标签，粘贴多个 SKU 从 JST 拉取。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ยอดไม่ตรงไม่ได้แปลว่าผิดเสมอ — อาจเป็นบิลที่ขายแล้วแต่ JST ยังไม่ยืนยัน ให้ดูแท็บ \"ตรวจความตรงกัน\" ประกอบ", "A difference isn't always an error — it may be bills sold but not yet confirmed by JST. Check the Reconciliation tab too.", "数量不符不一定是错误 — 可能是已售但 JST 尚未确认的单据。请同时查看「核对」标签。"],
      },
    ],
  },

  // ───────────────────────── OneWarehouse: ส่งบิล ตรวจ ผูก ซิงก์ ─────────────────────────
  {
    id: "sys-ow-flows",
    group: "system",
    title: ["คลังกลาง: ส่งบิล ตรวจตรง ผูกสาขา ซิงก์", "OneWarehouse: bills, recon, links, auto sync", "中央仓：推单、核对、绑定、自动同步"],
    summary: ["ติดตามคิวส่งบิลขายไป OW ตรวจความตรงกัน 3 ระบบ ผูกคลัง/สาขาขาย และเปิดซิงก์อัตโนมัติ", "Track the sales-to-OW queue, reconcile the 3 systems, link warehouses/sales branches and run auto sync", "跟踪销售推送队列、三方核对、绑定仓库/销售门店并开启自动同步"],
    pages: ["/admin/onewarehouse"],
    start: "/admin/onewarehouse?tab=sales",
    minutes: 4,
    perm: "integration.manage",
    steps: [
      {
        title: ["ข้อมูลไหลจาก POS ไปคลังกลาง", "Data flowing from POS to OW", "数据从 POS 流向中央仓"],
        body: ["ทุกบิลขายใน POS ต้องส่งไป OneWarehouse เพื่อให้ JST ตัดสต๊อกจริง เรื่องนี้พาดู 4 แท็บที่ดูแลเส้นทางนี้: ส่งบิลขาย → ตรวจความตรงกัน → ผูกสาขา → ซิงก์อัตโนมัติ", "Every POS sale must reach OneWarehouse so JST deducts real stock. This guide covers the 4 tabs that run that path: Sales to OW → Reconciliation → Branch links → Auto sync.", "每张 POS 销售单都须送达 OneWarehouse，JST 才会扣减真实库存。本指南介绍维护此流程的 4 个标签：销售推送 → 核对 → 门店绑定 → 自动同步。"],
        tip: ["ทุกปุ่มในเรื่องนี้ทำงานกับข้อมูลจริงของบริษัท กดเมื่อแน่ใจเท่านั้น", "Every button here acts on live company data — press only when sure.", "本主题中的按钮都作用于公司真实数据，确认后再操作。"],
      },
      {
        target: "sys-ow-sales",
        title: ["คิวส่งบิลขาย", "Sales queue", "销售推送队列"],
        body: ["การ์ดบนสุด: ส่งสำเร็จ · รอส่ง · รอลองใหม่ · ติด (ต้องแก้) — กรองรายการได้ว่า ทั้งหมด / มีปัญหา / สำเร็จ / รอส่ง\nบิลถูกส่งอัตโนมัติทุกรอบ แต่บิลของสาขาที่ยังไม่ผูก \"สาขาขาย OW\" จะติดค้างจนกว่าจะผูก", "Top cards: Delivered · Queued · Retry pending · Blocked (needs fix); filter All / Problems / Delivered / Queued.\nBills go out automatically each run, but bills from branches without a linked OW sales branch stay blocked until linked.", "顶部卡片：发送成功 · 待发送 · 待重试 · 受阻（需处理）；可筛选 全部/有问题/成功/待发送。\n单据每轮自动发送，但未绑定 OW 销售门店的门店单据会受阻直至绑定。"],
      },
      {
        target: "sys-ow-sales-send",
        title: ["ส่งทันที / แก้ SN", "Send now / fix SN", "立即发送 / 修正 SN"],
        body: ["\"ส่งคิวตอนนี้\" สั่งส่งโดยไม่รอรอบ · บิลที่ล้มเหลวกด \"ลองใหม่\" ได้\nบิลสถานะ \"รอแก้ SN\" = SN ที่สแกนตอนขายไม่ถูก OW จะยังไม่ตัดสต๊อก/ไม่เปิดบิล JST จนกว่าจะส่ง SN ที่ถูก พร้อมเหตุผล", "\"Send queue now\" pushes without waiting · failed bills have \"Retry\".\n\"Awaiting SN fix\" = the scanned SN was wrong; OW won't deduct stock or open the JST bill until you send the correct SN with a reason.", "「立即发送队列」无需等待 · 失败单据可点「重试」。\n「待修正 SN」= 销售时扫描的 SN 有误；提交正确 SN 及原因前，OW 不扣库存也不开 JST 单。"],
        tip: ["ก่อนแก้ SN ให้ตรวจกล่องจริงก่อนทุกครั้ง เหตุผลที่ใส่จะถูกเก็บในประวัติ SN ของบิล", "Always check the physical box before fixing an SN — your reason is kept in the bill's SN history.", "修正 SN 前务必核对实物包装 — 填写的原因会记入单据的 SN 历史。"],
      },
      {
        target: "sys-ow-tabs",
        action: "click",
        title: ["ไปแท็บ \"ตรวจความตรงกัน\"", "Go to \"Reconciliation\"", "前往「核对」"],
        body: ["กดแท็บ \"ตรวจความตรงกัน\" ในแถบด้านบน", "Press the \"Reconciliation\" tab in the bar above.", "点击上方栏中的「核对」标签。"],
      },
      {
        target: "sys-ow-recon",
        title: ["ตรวจ 3 ระบบให้ตรงกัน", "Reconcile 3 systems", "三方核对"],
        body: ["เทียบระบบเรา (POS) ↔ คลังกลาง (OW) ↔ JST ทีละช่อง: เลขอ้างอิง ยอด สินค้า SN การชำระ เวลา สถานะ\nการ์ด บิลขาย / ใบโอน / สต๊อก บอกจำนวนที่ตรงกัน ไม่ตรง และรอผล — กดการ์ดเพื่อกรองเฉพาะประเภทนั้น", "Compares POS ↔ OW ↔ JST field by field: reference, amount, products, SN, payment, time, status.\nThe Sales bill / Transfer / Stock cards show match, mismatch and pending — click one to filter.", "逐字段比对 POS ↔ OW ↔ JST：参考号、金额、商品、SN、付款、时间、状态。\n销售单/调拨单/库存卡片显示一致、不一致和待定数，点击可筛选。"],
      },
      {
        target: "sys-ow-recon-run",
        title: ["ตรวจตอนนี้", "Check now", "立即核对"],
        body: ["กดเพื่อตรวจรอบใหม่ ผลทุกรอบถูกเก็บเป็นหลักฐาน เลือกดูรอบเก่าได้จากรายการรอบข้างปุ่ม", "Runs a new check; every run is kept as evidence and older runs can be picked from the list beside the button.", "运行新一轮核对；每轮结果留存为凭证，可从按钮旁列表查看旧轮次。"],
      },
      {
        target: "sys-ow-tabs",
        action: "click",
        title: ["ไปแท็บ \"ผูกสาขา\"", "Go to \"Branch links\"", "前往「门店绑定」"],
        body: ["กดแท็บ \"ผูกสาขา\"", "Press the \"Branch links\" tab.", "点击「门店绑定」标签。"],
      },
      {
        target: "sys-ow-links",
        title: ["ผูกคลังและสาขาขาย", "Link warehouse & sales branch", "绑定仓库与销售门店"],
        body: ["แต่ละสาขา POS ผูกได้ 2 อย่าง: \"คลัง OW\" ใช้กับใบโอน (ต้องผูกทั้งต้นทางและปลายทาง ใบโอนจึงวิ่งผ่าน OW) และ \"สาขาขาย OW\" ใช้ส่งบิลขาย\nสาขาที่ผูกคลังแล้วมีปุ่ม \"ปรับยอดจาก OW\" เพื่อดึงยอดคงคลังจาก OW มาตั้งให้ POS", "Each POS branch links two things: an \"OW warehouse\" for transfers (both ends must be linked for a transfer to run through OW) and an \"OW sales branch\" for sales bills.\nLinked branches get \"Reconcile from OW\" to set POS stock from OW.", "每个 POS 门店可绑定两项：「OW 仓库」用于调拨（两端都绑定才经 OW）和「OW 销售门店」用于推送销售单。\n已绑定仓库的门店有「按 OW 调整库存」按钮，以 OW 库存设置 POS 库存。"],
        tip: ["\"ปรับยอดจาก OW\" เปลี่ยนยอดสต๊อกจริงของสาขา — ระบบข้ามสินค้าที่เพิ่งโอน/รับภายใน 10 นาที และหักบิลที่ JST ยังไม่ยืนยันให้แล้ว ทำนอกเวลาขายจะปลอดภัยที่สุด", "\"Reconcile from OW\" changes real branch stock — it skips items transferred/received in the last 10 minutes and nets out bills JST hasn't confirmed. Safest outside selling hours.", "「按 OW 调整库存」会修改门店真实库存 — 会跳过 10 分钟内调拨/收货的商品，并扣除 JST 未确认的单据。最好在非营业时间操作。"],
      },
      {
        target: "sys-ow-tabs",
        action: "click",
        title: ["ไปแท็บ \"ซิงก์อัตโนมัติ\"", "Go to \"Auto sync\"", "前往「自动同步」"],
        body: ["กดแท็บ \"ซิงก์อัตโนมัติ\" (แท็บสุดท้าย)", "Press the \"Auto sync\" tab (the last one).", "点击「自动同步」标签（最后一个）。"],
      },
      {
        target: "sys-ow-auto",
        title: ["เปิด/ปิดซิงก์อัตโนมัติ", "Turn auto sync on/off", "开关自动同步"],
        body: ["ซ้าย: สถานะ (เปิด/ปิด · Worker ติดต่ออยู่ไหม) เลือกรอบงานสาขา 30/60/120/300 วินาที แล้วกดเปิด/ปิด หรือ \"บันทึกรอบใหม่\" · บอกเวลาสำเร็จล่าสุดและแคตตาล็อกเต็มล่าสุด\nขวา: ประวัติรอบซิงก์ และรายการรอส่งกลับ OW", "Left: status (on/off · worker connected?), choose the branch job interval 30/60/120/300 s, then turn on/off or \"Save interval\"; shows last success and last full catalog.\nRight: sync run history and items pending to OW.", "左侧：状态（开/关 · Worker 是否连接），选择门店任务周期 30/60/120/300 秒后开关或「保存新周期」；显示最近成功及最近完整目录时间。\n右侧：同步历史和待回传 OW 的事件。"],
        tip: ["\"Worker ยังไม่ติดต่อ\" = ตัวทำงานเบื้องหลังไม่ได้รัน บิลจะไม่ถูกส่งเอง แจ้งผู้ดูแลระบบ", "\"Worker not connected\" = the background worker isn't running, so bills won't send by themselves — tell the system admin.", "「Worker 未连接」= 后台进程未运行，单据不会自动发送 — 请通知系统管理员。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ลำดับตั้งค่าสาขาใหม่: ผูกคลัง + สาขาขาย → ผูกพนักงานขาย JST (บิลจะส่งชื่อคนขายไปด้วย) → ดูคิวบิลให้ \"ส่งสำเร็จ\" → ตรวจความตรงกันเป็นระยะ", "New-branch order: link warehouse + sales branch → link JST salespeople (bills carry the seller) → watch the queue reach \"Delivered\" → reconcile regularly.", "新门店设置顺序：绑定仓库 + 销售门店 → 绑定 JST 销售员（单据会带销售员）→ 确认队列「发送成功」→ 定期核对。"],
      },
    ],
  },

  // ───────────────────────── นำเข้าแคตตาล็อก ─────────────────────────
  {
    id: "sys-catalog-import",
    group: "system",
    title: ["นำเข้าแคตตาล็อกจาก OneWarehouse", "Import the OneWarehouse catalog", "导入 OneWarehouse 目录"],
    summary: ["อ่านรายการสินค้าจากคลังกลาง เติมรายละเอียด ตรวจก่อนนำเข้าทีละชุด และผูกคลังกับสาขา", "Read the central catalog, fill details, review before importing in batches, and map warehouse to branch", "读取中央目录、补充详情、分批审核导入，并将仓库关联门店"],
    pages: ["/admin/catalog-sync"],
    start: "/admin/catalog-sync",
    minutes: 4,
    perm: "integration.manage",
    steps: [
      {
        title: ["นำเข้าแคตตาล็อก ≠ รับของเข้าคลัง", "Catalog import ≠ goods receipt", "目录导入 ≠ 入库"],
        body: ["หน้านี้ดึง \"ข้อมูลสินค้า\" (ชื่อ ราคา บาร์โค้ด นโยบาย SN) จากคลังกลางมาสร้าง/อัปเดตในระบบเรา ไม่ได้เพิ่มจำนวนสต๊อก\nสินค้าใหม่ถูกสร้างแบบปิดขายไว้ก่อนเสมอ ค่าว่างจากต้นทางไม่ลบข้อมูลเดิม และไม่ปิดสินค้าที่ไม่พบ", "This page brings product data (name, price, barcode, SN policy) from the central warehouse into POS — it doesn't add stock.\nNew products are always created as not-for-sale, blank source values never erase ours, and missing products aren't disabled.", "此页从中央仓导入商品资料（名称、价格、条码、SN 策略）到 POS，不增加库存。\n新商品始终以停售状态创建，源端空值不会覆盖现有数据，未找到的商品也不会被停用。"],
      },
      {
        target: "sys-cs-steps",
        title: ["3 ขั้นตอน", "3 steps", "3 个步骤"],
        body: ["1 อ่าน & เติมรายละเอียด → 2 ตรวจ & นำเข้า → 3 ผูกคลังกับสาขา\nเลขบนขั้นที่ 2 = จำนวนรายการที่พร้อมนำเข้า · จุดส้มบนขั้นที่ 3 = คลังที่เลือกยังไม่ผูกสาขา", "1 Read & fill details → 2 Review & import → 3 Map warehouse to branch.\nThe number on step 2 = items ready; an orange dot on step 3 = the chosen warehouse isn't mapped yet.", "1 读取并补充详情 → 2 审核并导入 → 3 仓库关联门店。\n第 2 步上的数字 = 可导入项数；第 3 步橙点 = 所选仓库尚未关联门店。"],
      },
      {
        target: "sys-cs-progress",
        title: ["แถบสถานะรอบ", "Run status bar", "轮次状态栏"],
        body: ["ไล่ขั้น: กำลังอ่านรายการ → เติมรายละเอียด → รอตรวจนำเข้า → นำเข้าแล้ว\nตัวเลข: พบจากต้นทาง · เติมแล้ว · รอเติม · อ่านไม่ได้ · ขัดแย้ง · นำเข้าแล้ว", "Phases: Reading list → Filling details → Awaiting review → Imported.\nCounts: found · filled · pending · unreadable · conflicts · imported.", "阶段：读取列表 → 补充详情 → 待审核 → 已导入。\n数字：源端发现 · 已补充 · 待补充 · 无法读取 · 冲突 · 已导入。"],
      },
      {
        target: "sys-cs-new",
        title: ["เริ่มรอบ หรือทำต่อ", "Start or resume a run", "开始或继续轮次"],
        body: ["เลือกคลังที่จะใช้ตรวจยอด (ล็อกไว้กับรอบนี้) แล้วกด \"สร้างรอบซิงก์ใหม่\" — หรือเลือกรอบเดิมเพื่อทำต่อ\nด้านขวากด \"ทำต่อจนพร้อมตรวจนำเข้า\" ระบบอ่านทีละหน้าจนครบ กดพักได้ และ \"ลองใหม่เฉพาะที่ผิดพลาด\"", "Choose the warehouse for the stock check (locked to this run) and press \"New sync run\" — or pick an earlier run to resume.\nOn the right press \"Continue until ready for review\"; it reads page by page, can be paused, and \"Retry failed only\".", "选择用于核对库存的仓库（锁定于本轮），点「新建同步轮次」— 或选择旧轮次继续。\n右侧点「继续至可审核导入」，系统逐页读取，可暂停，并可「仅重试失败项」。"],
        tip: ["ถ้าหยุดกลางทาง ข้อมูลและจุดทำต่อยังเก็บไว้ ไม่ต้องเริ่มใหม่", "If it stops midway, data and the resume point are kept — no need to restart.", "中途停止时数据和续传点会保留，无需重来。"],
      },
      {
        target: "sys-cs-steps",
        action: "click",
        title: ["ไปขั้น 2 ตรวจ & นำเข้า", "Go to step 2", "前往第 2 步"],
        body: ["กดขั้น \"2 ตรวจ & นำเข้า\"", "Press \"2 Review & import\".", "点击「2 审核并导入」。"],
      },
      {
        target: "sys-cs-review",
        title: ["ตรวจทีละรายการ", "Review item by item", "逐项审核"],
        body: ["กรอง: ใหม่ · สินค้าเดิม · ขัดแย้ง · ผิดพลาด · นำเข้าแล้ว — ดูผลจับคู่ ราคา POS → JST ยอดคลัง และความพร้อม\nกด \"ดู\" เพื่อเทียบสินค้า POS เดิมกับข้อมูล JST ข้างกัน", "Filter: New · Existing · Conflict · Error · Imported — see match, price POS → JST, warehouse qty and readiness.\nPress \"View\" to compare the existing POS product with JST side by side.", "筛选：新 · 现有 · 冲突 · 错误 · 已导入 — 查看匹配结果、价格 POS → JST、仓库数量和就绪状态。\n点「查看」并排对比现有 POS 商品与 JST 资料。"],
        tip: ["รายการ \"ขัดแย้ง\" หรือข้อมูลยังไม่ครบ ระบบไม่ให้เลือกนำเข้า ต้องแก้ที่ต้นทางก่อน", "\"Conflict\" or incomplete items can't be selected — fix them at the source first.", "「冲突」或资料不全的项目无法勾选导入，需先在源端修正。"],
      },
      {
        target: "sys-cs-select",
        title: ["เลือกที่พร้อม", "Select ready items", "选择就绪项"],
        body: ["กดเพื่อเลือกรายการที่พร้อมในหน้านั้น สูงสุดครั้งละ 50 รายการ หรือติ๊กเลือกเองทีละแถว", "Selects ready items on the page, up to 50 at a time — or tick rows yourself.", "选择本页就绪项，每次最多 50 项，或自行逐行勾选。"],
      },
      {
        target: "sys-cs-import",
        title: ["ตรวจและนำเข้า", "Review & import", "审核并导入"],
        body: ["กดแล้วจะมีหน้าต่างยืนยันขอบเขต: สินค้าใหม่ = ปิดขาย · สินค้าเดิมคง product_id/สถานะ/สต๊อก/ประวัติไว้\nค่าเริ่มต้นเก็บราคาเดิม — ติ๊ก \"อัปเดตราคาขายสินค้าเดิม\" เฉพาะเมื่อตั้งใจจะเปลี่ยนราคา", "A confirmation shows the scope: new products = not for sale · existing ones keep product_id, status, stock and history.\nExisting prices are kept by default — tick \"Update existing products' sale prices\" only if you mean to change prices.", "会弹出范围确认：新商品 = 停售 · 现有商品保留 product_id、状态、库存和历史。\n默认保留原价 — 只有确定要改价时才勾选「更新现有商品售价」。"],
        tip: ["นำเข้าแล้วสินค้าใหม่ยังขายไม่ได้ ต้องไปตรวจราคา/หมวด/SN และเปิดขายในหน้าสินค้าอีกครั้ง", "Imported new products can't be sold yet — check price/category/SN and activate them on the Products page.", "导入的新商品尚不可售，需在商品页核对价格/分类/SN 后再启用。"],
      },
      {
        target: "sys-cs-steps",
        action: "click",
        title: ["ขั้น 3 ผูกคลังกับสาขา", "Step 3: map warehouse", "第 3 步：关联仓库"],
        body: ["กดขั้น \"3 ผูกคลังกับสาขา\" แล้วเลือกสาขาให้คลังของรอบนี้ กด \"บันทึกการผูกคลัง\" — ผูกแล้วหน้าคลังกลางจะเทียบยอดคลังกับสต๊อกสาขาให้อัตโนมัติ", "Press \"3 Map warehouse to branch\", choose the branch for this run's warehouse and \"Save mapping\" — the OneWarehouse page then compares stock automatically.", "点「3 仓库关联门店」，为本轮仓库选择门店并「保存关联」— 之后中央仓页面会自动对比库存。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["สรุป: อ่านให้ครบ → ตรวจและนำเข้าเป็นชุด ๆ → ผูกคลัง → ไปเปิดขายสินค้าใหม่ในหน้าสินค้า", "Recap: read fully → review & import in batches → map the warehouse → activate new products on the Products page.", "总结：完整读取 → 分批审核导入 → 关联仓库 → 到商品页启用新商品。"],
      },
    ],
  },

  // ───────────────────────── ยอดขายระบบเดิม (Lark) ─────────────────────────
  {
    id: "sys-legacy-sales",
    group: "system",
    title: ["ยอดขายระบบเดิม (Lark)", "Legacy sales (Lark)", "旧系统销售 (Lark)"],
    summary: ["ดึงยอดขายจากระบบเดิมผ่าน Dataverse จับคู่ร้าน/พนักงานกับระบบเรา และตั้งวันเริ่มใช้ POS กันยอดซ้ำ", "Pull legacy sales via Dataverse, map stores/staff to ours, and set POS go-live dates to avoid double counting", "通过 Dataverse 拉取旧系统销售，匹配门店/员工，并设置 POS 上线日防重复计算"],
    pages: ["/admin/dataverse"],
    start: "/admin/dataverse",
    minutes: 4,
    perm: "integration.manage",
    steps: [
      {
        title: ["ทำไมต้องมียอดระบบเดิม", "Why legacy sales", "为何需要旧系统销售"],
        body: ["ระหว่างที่บางสาขายังขายผ่าน Lark ยอดขายเหล่านั้นถูกดึงมาแสดงในหน้ายอดขายคู่กับ POS พร้อมป้ายแหล่งข้อมูล ทำให้เห็นภาพรวมครบในที่เดียว\nข้อมูลนี้อ่านอย่างเดียว อัปเดตเอง: เดือนนี้ทุก 15 นาที เดือนก่อนทุกชั่วโมง", "While some branches still sell through Lark, those sales are pulled in and shown next to POS on the Sales page with a source tag, so you see the full picture.\nRead-only and auto-updated: this month every 15 min, last month hourly.", "部分门店仍在 Lark 销售期间，这些销售会被拉取并在销售页与 POS 并列显示（带来源标签），一处看全。\n只读并自动更新：本月每 15 分钟，上月每小时。"],
      },
      {
        target: "sys-dv-status",
        title: ["สถานะการเชื่อมต่อ", "Connection status", "连接状态"],
        body: ["\"เชื่อมต่อ Dataverse แล้ว\" = ดึงได้ · ถ้าขึ้นสีแดงว่ายังไม่ได้ตั้งค่าคีย์ ปุ่มดึงข้อมูลทั้งหมดจะกดไม่ได้ ต้องให้ผู้ดูแลระบบตั้งคีย์บนเซิร์ฟเวอร์", "\"Dataverse connected\" = ready · if red (key not set), pull buttons are disabled until the admin sets the key on the server.", "「已连接 Dataverse」= 可拉取 · 若显示红色（未设置密钥），拉取按钮不可用，需管理员在服务器设置密钥。"],
      },
      {
        target: "sys-dv-totals",
        title: ["ยอดรวมที่ดึงมา", "Imported totals", "已导入汇总"],
        body: ["ยอดขาย · จำนวนบิล · จำนวนบรรทัดสินค้าและจำนวนเดือนที่มีข้อมูล", "Sales amount · bills · product lines and months covered.", "销售额 · 单据数 · 商品行数及覆盖月数。"],
      },
      {
        target: "sys-dv-backfill",
        title: ["ดึงย้อนหลัง / ดึงเดือนนี้ใหม่", "Backfill / refresh this month", "回填 / 刷新本月"],
        body: ["เลือกตั้งแต่เดือน–ถึงเดือน แล้วกด \"ดึงย้อนหลัง\" ระบบดึงทีละเดือนพร้อมแถบความคืบหน้า · \"ดึงเดือนนี้ใหม่\" ใช้เมื่ออยากได้ตัวเลขล่าสุดทันที", "Pick from–to months and press \"Backfill\"; it pulls month by month with a progress bar · \"Refresh this month\" gets the latest numbers right away.", "选择起止月份后点「回填」，系统逐月拉取并显示进度 · 「刷新本月」可立即获取最新数据。"],
        tip: ["ระหว่างดึงย้อนหลังต้องเปิดหน้านี้ค้างไว้จนเสร็จ ถ้าปิดหน้า เดือนที่เหลือจะไม่ถูกดึง", "Keep this page open during a backfill — closing it stops the remaining months.", "回填期间请保持此页打开，关闭会中断剩余月份。"],
      },
      {
        target: "sys-dv-months",
        title: ["ข้อมูลรายเดือน", "By month", "按月数据"],
        body: ["ทุกเดือนบอกจำนวนบิล บรรทัด ยอดขาย บรรทัดที่ยังไม่จับคู่สาขา และเวลาอัปเดตล่าสุด กด \"ดึงใหม่\" เฉพาะเดือนนั้นได้", "Each month shows bills, lines, sales, unmapped lines and last sync; press \"Refresh\" for just that month.", "每月显示单据、行数、销售额、未匹配门店行数和最后同步时间，可单独「刷新」该月。"],
      },
      {
        target: "sys-dv-places",
        title: ["จับคู่ร้าน → สาขา", "Map stores → branches", "匹配门店"],
        body: ["ระบบจับคู่ชื่อร้านในระบบเดิมกับสาขาเราอัตโนมัติ (บอก % ความมั่นใจ) ถ้าผิดให้เลือกสาขาใหม่จากรายการ — ที่แก้เองระบบจะไม่ทับ\nอีเวนต์ไม่ต้องผูกสาขา", "Legacy store names are auto-matched to our branches (with a confidence %); if wrong, pick the right branch — manual choices are never overwritten.\nEvents don't need a branch.", "系统自动将旧系统门店名匹配到我方门店（附置信度 %）；若有误请重新选择，手动设置不会被覆盖。\n活动无需绑定门店。"],
        tip: ["ร้านที่ยังไม่จับคู่ ยอดยังแสดงด้วยชื่อเดิม แต่เห็นเฉพาะคนที่ดูได้ทั้งบริษัท ผู้จัดการสาขาจะไม่เห็นยอดนั้น", "Unmatched stores still show under their old name, but only to company-wide viewers — branch managers won't see them.", "未匹配门店的销售仍以旧名称显示，但仅全公司权限者可见，门店经理看不到。"],
      },
      {
        target: "sys-dv-golive",
        title: ["วันเริ่มใช้ POS", "POS go-live date", "POS 上线日"],
        body: ["ตั้งวันที่สาขาเริ่มขายด้วย POS ตั้งแต่วันนั้นหน้ายอดขายนับจาก POS และไม่นับยอด Lark ของสาขานั้น (ข้อมูล Lark ยังเก็บไว้ครบ)\nเว้นว่าง = ยังนับทั้งสองระบบ", "Set the date a branch started selling on POS; from then, the Sales page counts POS and ignores that branch's Lark sales (Lark data is kept).\nBlank = both systems still count.", "设置门店开始使用 POS 的日期；此后销售页按 POS 计算，不再计入该门店 Lark 销售（Lark 数据仍保留）。\n留空 = 两个系统都计入。"],
        tip: ["ถ้าลืมตั้งวันนี้ ช่วงที่ใช้สองระบบคู่กันยอดจะถูกนับซ้ำ", "Forgetting this date double-counts sales while both systems run.", "忘记设置会在双系统并行期间重复计算销售。"],
      },
      {
        target: "sys-dv-people",
        title: ["จับคู่พนักงานขาย", "Map salespeople", "匹配销售员"],
        body: ["ระบบเดิมส่งชื่อพนักงานแบบพิมพ์เอง ระบบจับคู่ให้อัตโนมัติเมื่อชัดเจนว่าเป็นคนเดียว ที่เหลือเลือกเองได้ · ใช้ตัวกรอง \"เฉพาะที่ยังไม่จับคู่\" เพื่อไล่ทำให้ครบ", "Legacy names are free text; they're auto-matched when exactly one person fits, the rest you pick yourself · use \"Unmatched only\" to work through them.", "旧系统员工名为手动输入；唯一匹配时自动关联，其余可手动选择 · 用「仅未匹配」逐个处理。"],
      },
      {
        target: "sys-dv-runs",
        title: ["ประวัติการดึง", "Sync log", "同步记录"],
        body: ["ทุกรอบบอกเวลา ช่วงวันที่ แบบ (อัตโนมัติ/ย้อนหลัง/กดเอง) จำนวนที่ดึงมา ที่ลบออก และผล ถ้าล้มเหลวชี้เมาส์ที่คำว่าล้มเหลวเพื่อดูสาเหตุ", "Each run shows time, range, kind (auto/backfill/manual), fetched, removed and result; hover \"Failed\" for the reason.", "每轮显示时间、范围、方式（自动/回填/手动）、获取数、删除数和结果；失败时将鼠标移到「失败」查看原因。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["งานหลัก 3 อย่าง: จับคู่ร้านให้ครบ · จับคู่พนักงาน · ตั้งวันเริ่มใช้ POS ทุกสาขาที่ย้ายมาแล้ว", "Three key jobs: map every store · map salespeople · set the go-live date for every migrated branch.", "三项要务：匹配全部门店 · 匹配销售员 · 为已迁移门店设置上线日。"],
      },
    ],
  },

  // ───────────────────────── แคตตาล็อก & แบรนด์ (Dataverse) ─────────────────────────
  {
    id: "sys-dv-catalog",
    group: "system",
    title: ["แคตตาล็อก & แบรนด์จาก Dataverse", "Dataverse catalog & brands", "Dataverse 目录与品牌"],
    summary: ["ดูสภาพสินค้า (ปกติ/ตัวโชว์/ชำรุด/อะไหล่) ยืนยันแบรนด์อัตโนมัติ รายการที่ต้องแก้ต้นทาง และสถานะ publish", "Unit condition (normal/display/damaged/spare), confirm auto brands, fix-at-source lists and publish status", "商品状态（正常/展示机/残次/配件）、确认自动品牌、需源头修正清单与发布状态"],
    pages: ["/admin/dataverse"],
    start: "/admin/dataverse?tab=catalog",
    minutes: 3,
    perm: "integration.manage",
    steps: [
      {
        title: ["คลังข้อมูลกลาง Dataverse", "The Dataverse master", "Dataverse 主数据"],
        body: ["Dataverse เป็นแหล่งข้อมูลกลางของชื่อสินค้า แบรนด์ และสภาพสินค้า ระบบดึงมาใช้แบบอ่านอย่างเดียว ไม่เขียนกลับ\nแท็บนี้ช่วยดูว่าข้อมูลที่ได้มาครบไหม และอะไรต้องให้ทีมต้นทางแก้", "Dataverse is the master for product names, brands and condition. POS reads it only — never writes back.\nThis tab shows whether the data is complete and what the source team must fix.", "Dataverse 是商品名称、品牌和状态的主数据源，POS 只读不回写。\n此标签显示数据是否完整及需源头团队修正的内容。"],
      },
      {
        target: "sys-dv-tabs",
        title: ["แท็บแคตตาล็อก & แบรนด์", "Catalog & brands tab", "目录与品牌标签"],
        body: ["หน้านี้มี 2 แท็บ: ยอดขาย (Lark) และ แคตตาล็อก & แบรนด์ — ตอนนี้อยู่ที่แท็บแคตตาล็อก", "Two tabs: Sales (Lark) and Catalog & brands — you're on Catalog now.", "共两个标签：销售 (Lark) 与 目录与品牌 — 当前在目录标签。"],
      },
      {
        target: "sys-dvc-head",
        title: ["จำนวน SKU และรอบล่าสุด", "SKUs & last run", "SKU 与最近一轮"],
        body: ["บอกจำนวน SKU ที่ดึงมา (ผูกด้วย sku_id ที่ไม่เปลี่ยน) ระบบดึงเองทุก 6 ชั่วโมง และเวลารอบล่าสุด (✓ สำเร็จ ✗ ล้มเหลว — ถ้าล้มเหลวจะมีข้อความสีแดงบอกสาเหตุ)", "Shows how many SKUs were pulled (keyed by the unchanging sku_id), auto-sync every 6 hours, and the last run (✓ ok, ✗ failed — a red line explains failures).", "显示拉取的 SKU 数（以不变的 sku_id 关联），每 6 小时自动同步，以及最近一轮（✓ 成功，✗ 失败 — 失败时红字说明原因）。"],
      },
      {
        target: "sys-dvc-condition",
        title: ["สภาพสินค้า", "Unit condition", "商品状态"],
        body: ["ของใหม่ (ปกติ) · ตัวโชว์ · ชำรุด · อะไหล่ · ตัวอย่าง · ยังไม่ตรวจ — ใช้ค่าจาก MDM ตรง ๆ\nขายเป็นของใหม่ได้เฉพาะ \"ปกติ\" ส่วน \"ยังไม่ตรวจ\" ห้ามถือเป็นของใหม่ หน้าขายจะติดป้ายรอตรวจ", "New (normal) · display · damaged · spare · sample · unreviewed — taken straight from MDM.\nOnly \"normal\" sells as new; \"unreviewed\" must not be treated as new and is tagged at the POS.", "全新（正常）· 展示机 · 残次 · 配件 · 样品 · 未核查 — 直接取自 MDM。\n只有「正常」可作为全新销售；「未核查」不得视为全新，收银时会显示待核查标签。"],
        tip: ["\"คำใบ้จากรหัส\" เป็นแค่การเดาจากชื่อรหัส ไม่ได้เปลี่ยนสภาพจริง ทีม Dataverse ต้องแมปใน MDM", "\"Code hints\" are only guesses from the code; they don't change the real condition — Dataverse must map it in MDM.", "「编码提示」仅是根据编码的推测，不会改变真实状态，需 Dataverse 在 MDM 中映射。"],
      },
      {
        target: "sys-dvc-brands",
        title: ["ยืนยันแบรนด์อัตโนมัติ", "Confirm auto brands", "确认自动品牌"],
        body: ["แบรนด์ที่ระบบสร้างเองจาก Dataverse ขึ้นป้าย \"อัตโนมัติ · ยังไม่ตรวจ\" ตรวจชื่อแล้วกดยืนยัน (กดคืนเป็นอัตโนมัติได้)\nกรอง ทั้งหมด / สร้างเอง-ยืนยันแล้ว / อัตโนมัติ และดูจำนวน SKU ของใหม่ และยอด Lark ต่อแบรนด์", "Brands auto-created from Dataverse show \"Auto · unreviewed\"; check the name and confirm (you can revert to auto).\nFilter All / Manual-confirmed / Auto, and see SKUs, new units and Lark sales per brand.", "从 Dataverse 自动创建的品牌显示「自动 · 未审核」，核对名称后确认（可恢复为自动）。\n可筛选 全部/手动已确认/自动，并查看每个品牌的 SKU、全新数及 Lark 销售。"],
      },
      {
        target: "sys-dvc-fix",
        title: ["ต้องแก้ที่ต้นทาง", "Fix at source", "需源头修正"],
        body: ["รวมปัญหาที่ระบบเราแก้เองไม่ได้: SKU ไม่มีแบรนด์ · ยังแยกสภาพไม่ได้ · ตัวโชว์ที่หารุ่นของใหม่ไม่เจอ · ไม่มีหน่วยนับ · \"จัดการ SN\" ไม่ทราบ\nกดไอคอนคัดลอกเพื่อเอารายการไปส่งทีม Dataverse/JST", "Problems POS can't fix itself: SKUs without brand · unknown condition · display units without a new model · no unit · unknown serial tracking.\nUse the copy icon to send the list to the Dataverse/JST team.", "POS 无法自行修正的问题：无品牌 SKU · 状态未知 · 找不到对应全新品的展示机 · 无单位 · SN 管理未知。\n点复制图标将清单发给 Dataverse/JST 团队。"],
        tip: ["ห้ามแก้ข้อมูลเหล่านี้ใน POS เอง เพราะรอบดึงถัดไปจะดึงค่าจากต้นทางกลับมา ต้องแก้ที่ต้นทาง", "Don't patch these in POS — the next pull brings the source values back. Fix them at the source.", "不要在 POS 中自行修改 — 下一轮拉取会恢复源端值，必须在源头修正。"],
      },
      {
        target: "sys-dvc-publish",
        title: ["รอ Dataverse publish", "Awaiting publish", "等待发布"],
        body: ["ดูจำนวนสินค้าที่รวมกลุ่มแล้ว สินค้าหลาย SKU และหมวดหมู่ ถ้ายังมีแค่หมวด \"Unmapped\" แปลว่าต้นทางยังไม่ publish", "Shows merged products, multi-SKU products and categories; only an \"Unmapped\" category means the source hasn't published yet.", "显示已合并商品、多 SKU 商品和分类数；若只有「Unmapped」分类，说明源端尚未发布。"],
      },
      {
        target: "sys-dvc-sync",
        title: ["ดึงใหม่ทั้งหมด", "Full re-sync", "全量重新同步"],
        body: ["เมื่อทีม Dataverse แจ้งว่า publish เสร็จ ให้กด \"ดึงใหม่ทั้งหมด\" 1 ครั้ง ปกติระบบดึงเองตามรอบอยู่แล้ว", "When Dataverse announces a publish, press \"Full re-sync\" once; otherwise it syncs on its own schedule.", "Dataverse 通知发布完成后点一次「全量重新同步」；平时系统会按周期自动同步。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ยืนยันแบรนด์ที่ถูก ส่งรายการต้องแก้ให้ทีมต้นทาง แล้วรอให้ข้อมูลกลับมาในรอบดึงถัดไป", "Confirm correct brands, send fix lists to the source team, and let the next pull bring the fixes in.", "确认正确品牌，将修正清单发给源头团队，等待下一轮拉取带回修正。"],
      },
    ],
  },

  // ───────────────────────── สถานะการเชื่อมต่อ ─────────────────────────
  {
    id: "sys-status",
    group: "system",
    title: ["ตรวจสถานะการเชื่อมต่อ", "Check connection status", "查看连接状态"],
    summary: ["ไฟสถานะของระบบราคาและการเชื่อมต่อ ประวัติการดึงคลังกลาง/ยอด Lark พร้อมสาเหตุที่ล้มเหลวเป็นภาษาคน", "Status lights for pricing and integrations, plus catalog/Lark sync history with plain-language failure reasons", "价格与集成的状态灯，以及中央目录/Lark 同步历史和通俗失败原因"],
    pages: ["/admin/system-status"],
    start: "/admin/system-status",
    minutes: 4,
    perm: "integration.manage",
    steps: [
      {
        title: ["ทุกอย่างทำงานปกติไหม", "Is everything running?", "一切正常吗？"],
        body: ["หน้านี้ตอบคำถามเดียว: ข้อมูลไหลจากไหนไปไหน และจุดไหนมีปัญหา — ทุกไฟสถานะคิดจากข้อมูลจริง\nเราจะไล่อ่านทีละกล่องจากซ้ายไปขวา แล้วดูประวัติการดึงข้อมูลด้านล่าง", "This page answers one question: where does data flow and which part has a problem — every light comes from real data.\nWe'll read each box left to right, then the sync history below.", "此页回答一个问题：数据从哪流向哪、哪个环节有问题 — 每个状态灯都基于真实数据。\n我们将从左到右逐个查看，再看下方的同步历史。"],
      },
      {
        target: "sys-status-flow",
        title: ["แผนผังระบบราคา", "Pricing flow map", "价格流向图"],
        body: ["คลังกลาง Dataverse → ราคาหลัก → ราคาล่วงหน้า → ราคาโปร/ช่วงเวลา → ตัวคิดราคากลาง → หน้าร้าน/ตรวจตอนชำระ/จอลูกค้า\nไฟ: เขียว = ทำงาน · เหลือง = ควรดู · แดง = มีปัญหา · เทา = ไม่ได้ใช้ ป้ายบนหัวสรุปว่า \"มีปัญหา x จุด\" / \"ควรดู x จุด\" / \"ทุกจุดทำงานปกติ\"", "Dataverse catalog → list prices → scheduled prices → promos/period prices → price engine → POS / checkout check / customer display.\nLights: green = working · yellow = watch · red = problem · grey = unused. The header badge sums it up: \"x problem(s)\" / \"x to check\" / \"All good\".", "Dataverse 目录 → 标价 → 预设价格 → 促销/时段价 → 价格引擎 → 门店/结账核价/顾客屏。\n灯：绿 = 正常 · 黄 = 需关注 · 红 = 有问题 · 灰 = 未使用。标题徽标汇总：「x 个问题」/「x 项需关注」/「全部正常」。"],
        tip: ["สถานะถูกจำไว้ราว 60 วินาที — กดไอคอนลูกศรวนบนหัวกล่องเพื่อดึงสถานะล่าสุดหลังแก้ปัญหา · ชี้เมาส์ที่กล่องเพื่อดูคำอธิบาย", "Status is cached for about 60 seconds — click the circular-arrow icon in the header to refresh after a fix · hover a box for details.", "状态约缓存 60 秒 — 修复后点标题上的刷新图标获取最新状态 · 鼠标悬停查看说明。"],
      },
      {
        target: "sys-status-flow",
        title: ["กล่อง 1: คลังกลาง Dataverse", "Box 1: Dataverse catalog", "第 1 格：Dataverse 目录"],
        body: ["ส่งชื่อ แบรนด์ สภาพ ราคาอ้างอิง และยอดขายย้อนหลัง มาใช้เทียบตอนตั้งราคา (อ่านอย่างเดียว ไม่เขียนกลับ)\nแดง = ดึงรอบล่าสุดล้มเหลว · เหลือง = ไม่ได้แคตตาล็อกใหม่เกิน 12 ชั่วโมง (ปกติดึงทุก 6 ชม.)", "Supplies names, brands, condition, reference prices and sales history used when pricing (read-only, never written back).\nRed = last sync failed · Yellow = no fresh catalog for over 12 hours (normally every 6 h).", "提供名称、品牌、状况、参考价和历史销量，供定价参考（只读，不回写）。\n红 = 最近一次同步失败 · 黄 = 超过 12 小时未获取新目录（通常每 6 小时）。"],
      },
      {
        target: "sys-status-flow",
        title: ["กล่อง 2: ราคาหลัก", "Box 2: List prices", "第 2 格：标价"],
        body: ["บอก \"มีราคา x / ทั้งหมด\" — ราคาหลักคือฐานของทุกราคา ราคา 0 = หน้าร้านขายไม่ได้และกฎโปรคิดไม่ได้\nแดง \"⚠ เปิดขายแต่ไม่มีราคา\" = สินค้าเปิดขายแล้วแต่ยังไม่มีราคา ต้องรีบตั้งราคา · เหลือง = มีสินค้าที่ยังไม่มีราคาแต่ยังไม่เปิดขาย", "Shows \"x / total priced\" — the list price is the base of every price; 0 = can't be sold and promos can't apply.\nRed \"⚠ on sale without price\" = enabled items with no price — price them now · Yellow = some unpriced items that aren't on sale yet.", "显示「已定价 x / 总数」— 标价是所有价格的基础；0 = 无法销售且促销无法计算。\n红「⚠ 在售无价」= 已上架但无价，须立即定价 · 黄 = 有未定价但尚未上架的商品。"],
      },
      {
        target: "sys-status-flow",
        title: ["กล่อง 3: ราคาล่วงหน้า", "Box 3: Scheduled prices", "第 3 格：预设价格"],
        body: ["\"รอเปลี่ยน x\" = ราคาที่ตั้งไว้ให้เปลี่ยนในอนาคต ตัวเปลี่ยนอัตโนมัติทำงานทุก 1 นาที\nแดง \"⚠ เลยเวลาแล้ว\" = ตัวเปลี่ยนอัตโนมัติอาจไม่ได้รัน — แต่หน้าร้านยังใช้ราคาใหม่ถูกต้อง เพราะตัวคิดราคาใช้ราคาใหม่ทันทีเมื่อถึงเวลา", "\"x pending\" = prices set to change in future; the auto job runs every minute.\nRed \"⚠ overdue\" = the auto job may be stopped — the till still uses the new price correctly, because the engine applies it the moment it's due.", "「待生效 x」= 预设的未来价格；自动任务每分钟运行。\n红「⚠ 逾期」= 自动任务可能未运行 — 但门店仍正确使用新价，因为价格引擎到时即生效。"],
        tip: ["เห็น \"เลยเวลาแล้ว\" ให้แจ้งผู้ดูแลระบบตรวจงานเบื้องหลัง ไม่ต้องไปแก้ราคาทีละตัว", "Seeing \"overdue\"? Ask the admin to check the background job — no need to re-edit prices one by one.", "看到「逾期」请通知管理员检查后台任务，无需逐个改价。"],
      },
      {
        target: "sys-status-flow",
        title: ["กล่อง 4: ราคาโปร / ช่วงเวลา", "Box 4: Promos / period prices", "第 4 格：促销 / 时段价"],
        body: ["\"กำลังใช้ x · รอเริ่ม y\" และจำนวนสินค้าที่ได้ราคาโปรตอนนี้ กฎโปรทับราคาหลักตามวัน/สาขา ลำดับความสำคัญ SKU > หมวด > แบรนด์ และกฎที่เริ่มทีหลังชนะ\nเหลือง \"⚠ มีกฎกำลังใช้แต่ไม่มีสินค้าได้ราคาโปร\" = กฎเปิดอยู่แต่ไม่ตรงสินค้าใดเลย — ตรวจ SKU/หมวด/แบรนด์และสาขาในกฎ", "\"x live · y upcoming\" plus how many products get a promo price now. Rules override list prices by date/branch; priority SKU > category > brand, and the later-starting rule wins.\nYellow \"⚠ Live rules but no product gets them\" = a rule is on but matches nothing — check its SKU/category/brand and branches.", "「生效 x · 待开始 y」及当前享受促销价的商品数。规则按日期/门店覆盖标价；优先级 SKU > 类别 > 品牌，后开始的规则优先。\n黄「⚠ 规则生效但无商品适用」= 规则开启但未匹配任何商品 — 检查其 SKU/类别/品牌与门店。"],
      },
      {
        target: "sys-status-flow",
        title: ["ตัวคิดราคากลาง และปลายทาง", "Price engine and outputs", "价格引擎与输出"],
        body: ["ตัวคิดราคากลางรวม ราคาหลัก + ล่วงหน้า + โปร ณ เวลา/สาขานั้น และใช้ตัวเดียวกันทั้งหน้าร้านและเซิร์ฟเวอร์\nปลายทาง: หน้าร้าน POS (บิล 7 วัน · ล่าสุดเมื่อไร) · ตรวจราคาตอนชำระเงิน (เซิร์ฟเวอร์คิดซ้ำทุกบิล กันราคาไม่ตรง) · จอลูกค้า/ใบเสร็จ\nเครื่องมือข้าง ๆ: AI ตรวจราคา (เหลือง = ไม่มีคีย์ AI ตรวจด้วยกฎอย่างเดียว) · ร่าง/ลิงก์แชร์ · ประวัติเปลี่ยนราคา 7/30 วัน", "The engine combines list + scheduled + promo for that time/branch and is the same on the till and the server.\nOutputs: POS (7-day bills · last bill) · checkout price check (server recomputes every bill) · customer display/receipt.\nRelated tools: AI price check (yellow = no AI key, rules only) · drafts/share links · price-change history 7/30 days.", "价格引擎合并该时间/门店的标价 + 预设 + 促销，门店与服务器共用同一引擎。\n输出：门店 POS（7 天单数 · 最近单据）· 结账核价（服务器逐单复核）· 顾客屏/小票。\n相关工具：AI 核价（黄 = 无 AI 密钥，仅规则）· 草稿/分享链接 · 7/30 天改价历史。"],
      },
      {
        target: "sys-status-runs",
        title: ["ประวัติการดึงข้อมูล", "Sync history", "同步历史"],
        body: ["ซ้าย: ดึงแคตตาล็อกคลังกลาง (Dataverse) ทุก 6 ชม. · ขวา: ดึงยอดขายระบบเดิม (Lark) ทุก 15 นาที\nหัวตารางบอกรอบล่าสุดสำเร็จ/ล้มเหลว และล้มเหลวกี่รอบจากรอบล่าสุด แต่ละแถวบอกเวลา สั่งเอง/อัตโนมัติ ระยะเวลา และจำนวนที่ได้ (SKU/สินค้า หรือ ดึง/บันทึก)", "Left: Dataverse catalog sync every 6 h · Right: legacy (Lark) sales sync every 15 min.\nThe header shows whether the last run passed and how many recent runs failed; each row shows time, manual/auto, duration and counts (SKUs/products or fetched/saved).", "左：Dataverse 目录同步，每 6 小时 · 右：旧系统（Lark）销售同步，每 15 分钟。\n表头显示最近一轮成功/失败及近期失败次数；每行显示时间、手动/自动、耗时和数量（SKU/商品 或 拉取/保存）。"],
      },
      {
        target: "sys-status-runs",
        title: ["อ่านสาเหตุที่ล้มเหลว", "Read failure reasons", "查看失败原因"],
        body: ["รอบที่ล้มเหลวมีคำอธิบายภาษาคนบรรทัดบน และข้อความต้นฉบับบรรทัดล่าง:\n• คีย์ Dataverse ไม่ถูกต้อง/หมดอายุ → ผู้ดูแลต้องแก้คีย์บนเซิร์ฟเวอร์\n• ติดต่อ Dataverse ไม่ได้ชั่วคราว → รอบถัดไปลองใหม่เอง\n• ฐานข้อมูลทำงานเกินเวลา → ขั้นจับคู่ช้าเกิน แจ้งผู้ดูแล", "Failed runs show a plain-language reason on top and the raw message below:\n• Dataverse key invalid/expired → the admin must fix the server key\n• Dataverse temporarily unreachable → the next run retries\n• Database step timed out → matching was too slow; tell the admin", "失败轮次上方显示通俗原因，下方显示原始信息：\n• Dataverse 密钥无效/过期 → 管理员须修正服务器密钥\n• 暂时无法连接 → 下一轮自动重试\n• 数据库超时 → 匹配过慢，请通知管理员"],
        tip: ["ถ้าเป็นเรื่องคีย์ กดดึงซ้ำกี่ครั้งก็ไม่หาย · ถ้าเป็นเน็ตหลุดชั่วคราวรอบเดียว ไม่ต้องตกใจ ดูว่ารอบถัดไปเขียวไหม", "Key problems won't go away by retrying · a single network blip is fine — check that the next run is green.", "密钥问题重试无效 · 单次网络中断无需担心，看下一轮是否变绿。"],
      },
      {
        target: "sys-status-sync",
        title: ["ดึงคลังกลางตอนนี้", "Sync catalog now", "立即同步目录"],
        body: ["ปุ่มบนหัวตารางคลังกลางสั่งดึงแคตตาล็อกทันที ไม่ต้องรอรอบ 6 ชม. เสร็จแล้วแจ้งจำนวน SKU และรีเฟรชสถานะให้\nถ้าไม่สำเร็จ จะขึ้นข้อความแดงพร้อมสาเหตุ", "The button on the catalog table header pulls the catalog right away instead of waiting 6 h; it reports the SKU count and refreshes the status.\nIf it fails you'll see a red message with the reason.", "目录表头的按钮可立即拉取目录，无需等待 6 小时，完成后提示 SKU 数并刷新状态。\n失败时会显示红色提示及原因。"],
      },
      {
        title: ["เสร็จแล้ว: ลำดับไล่ปัญหา", "Done: troubleshooting order", "完成：排查顺序"],
        body: ["มีคนแจ้งว่าราคาไม่อัปเดต ให้ไล่: ① ป้ายหัวแผนผังมีจุดแดง/เหลืองไหม ② กล่องไหนแดง อ่านบรรทัด ⚠ ③ ถ้าเป็นการดึงข้อมูล ดูประวัติและสาเหตุ ④ แก้แล้วกดรีเฟรชสถานะ", "When someone says prices aren't updating: ① any red/yellow in the header badge? ② which box is red — read its ⚠ line ③ if it's a sync, check history and reason ④ after fixing, refresh the status.", "有人反映价格未更新时：① 标题徽标是否有红/黄 ② 哪一格是红色，阅读其 ⚠ 行 ③ 若为同步问题，查看历史与原因 ④ 修复后刷新状态。"],
      },
    ],
  },
];
