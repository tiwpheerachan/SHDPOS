import type { GuideTopic } from "../types";

// แชทกับเพื่อนร่วมงาน (0179, 0180) — ปุ่มบนแถบด้านบนทั้งหลังบ้านและหน้าร้าน
export const CHAT: GuideTopic[] = [
  {
    id: "team-chat",
    group: "basic",
    title: ["แชทกับเพื่อนร่วมงาน", "Chat with colleagues", "与同事聊天"],
    summary: ["คุยตัวต่อตัวหรือเป็นกลุ่ม ส่งไฟล์และข้อมูลจากชีต และอนุมัติคำขอได้ในแชท", "Talk one-to-one or in groups, send files and sheet data, and approve requests in chat", "单聊或群聊，发送文件和表格数据，并可在聊天中审批"],
    pages: ["/admin"],
    start: "/admin",
    minutes: 5,
    perm: "chat.use",
    steps: [
      {
        target: "chat-open",
        title: ["ปุ่มแชท", "Chat button", "聊天按钮"],
        body: ["กดไอคอนข้อความบนแถบด้านบน แชทจะลอยอยู่มุมขวา ทำงานหน้าเดิมต่อได้\nตัวเลขสีแดงคือจำนวนที่ค้างอยู่ และขึ้นบนชื่อแท็บด้วย เมื่อมีข้อความใหม่จะเด้งบอกชื่อคนส่ง กดแล้วเปิดห้องนั้นทันที", "Press the message icon in the top bar. Chat floats at the right so you can keep working.\nThe red number is what's waiting for you, and it also shows on the browser tab. New messages pop up with the sender's name; press one to open that chat.", "点击顶部栏的消息图标，聊天窗口浮在右侧，不影响当前工作。\n红色数字为待处理数量，也会显示在浏览器标签上。新消息会弹出并显示发送人，点击即可打开聊天。"],
      },
      {
        target: "chat-new",
        open: ["chat-open"],
        title: ["เริ่มคุยหรือสร้างกลุ่ม", "Start a chat or group", "发起聊天或群组"],
        body: ["กดรูปดินสอ แล้วเลือกชื่อเพื่อคุยตัวต่อตัว หรือกด \"สร้างกลุ่ม\" เพื่อเลือกหลายคนและตั้งชื่อกลุ่ม\nกดชื่อทีมสาขาเพื่อเพิ่มทั้งทีมในครั้งเดียว", "Press the pencil, then pick a name to chat one-to-one, or press New group to pick several people and name it.\nPress a branch team to add everyone at once.", "点铅笔图标，选择姓名即可单聊，或点「新建群组」选择多人并命名。\n点击门店团队可一次添加全员。"],
        tip: ["คนที่ถูกเพิ่มเข้ากลุ่มทีหลังจะเห็นข้อความเก่าด้วย", "People added to a group later can also see earlier messages.", "后加入群组的人也能看到之前的消息。"],
      },
      {
        target: "chat-search",
        open: ["chat-open"],
        title: ["ค้นหา", "Search", "搜索"],
        body: ["ค้นชื่อคน ชื่อห้อง หรือคำในข้อความเก่าได้ในช่องเดียว\nในห้องแชทกดแว่นขยายเพื่อค้นเฉพาะห้องนั้น แล้วกดผลลัพธ์เพื่อไปที่ข้อความ", "Search people, chat names or words in old messages from one box.\nInside a chat, press the magnifier to search that chat and jump to a message.", "在同一个框中搜索联系人、聊天名称或历史消息内容。\n在聊天内点击放大镜可搜索该聊天并跳转到消息。"],
      },
      {
        target: "chat-filter",
        open: ["chat-open"],
        title: ["กรองแชทที่ค้าง", "Filter what's waiting", "筛选待处理聊天"],
        body: ["\"ยังไม่อ่าน\" คือห้องที่มีข้อความค้าง \"รอฉันตอบ\" คือห้องส่วนตัวที่อีกฝ่ายส่งมาล่าสุดแล้วคุณยังไม่ตอบ แยกดูส่วนตัวหรือกลุ่มก็ได้\nห้องที่อยากกลับมาตอบทีหลัง กด … แล้วเลือก \"ทำเป็นยังไม่อ่าน\" ห้องจะค้างไว้ให้", "Unread shows chats with new messages. To reply shows direct chats where the other person wrote last and you haven't answered. You can also split direct chats and groups.\nTo come back to a chat later, press … and choose Mark as unread.", "「未读」为有新消息的聊天；「待回复」为对方最后发言而您尚未回复的单聊；也可分开查看单聊和群组。\n想稍后再处理的聊天，点击 … 选择「标为未读」。"],
      },
      {
        target: "chat-more-filter",
        open: ["chat-open"],
        title: ["กรองตามสาขาและเรียงลำดับ", "Filter by branch and sort", "按门店筛选与排序"],
        body: ["เลือกสาขาของคู่สนทนา เฉพาะที่ปักหมุด ออนไลน์อยู่ หรือปิดแจ้งเตือนไว้ แล้วเรียงตามล่าสุด ค้างอ่านก่อน หรือชื่อ", "Choose the other person's branch, or only pinned, online or muted chats. Sort by latest, unread first or name.", "可按对方门店筛选，或仅显示置顶、在线、静音的聊天；可按最新、未读优先或名称排序。"],
      },
      {
        target: "chat-requests",
        open: ["chat-open", "chat-filter@3"],
        title: ["อนุมัติคำขอในแชท", "Approve requests in chat", "在聊天中审批"],
        body: ["ใบโอน คืนสินค้า ปรับสต๊อก และผลนับที่รอคุณอนุมัติ รวมอยู่ในแถว \"คำขอรออนุมัติ\" บนสุด\nกดอนุมัติแล้วกดยืนยันอีกครั้ง ถ้าไม่อนุมัติต้องใส่เหตุผล", "Transfers, returns, stock adjustments and counts waiting for you are in the Requests row at the top.\nPress approve, then confirm. Rejecting needs a reason.", "等待您审批的调拨、退货、库存调整和盘点都在顶部的「待审批」中。\n点击批准后再确认一次；拒绝需填写原因。"],
        tip: ["เรื่องที่คุณขอปรับหรือนับเอง ต้องให้คนอื่นอนุมัติ", "Adjustments you requested and counts you made need someone else to approve.", "您申请的调整或自己盘点的结果需由他人审批。"],
      },
      {
        title: ["ส่งคำขอให้คนอนุมัติ", "Send a request to its approver", "把申请发给审批人"],
        body: ["กด \"ส่งเข้าแชท\" ที่หน้าใบโอน คืนสินค้า ปรับสต๊อก หรือผลนับ หรือกด + ในห้องแชทแล้วเลือกคำขอ\nการ์ดแสดงสถานะล่าสุดเสมอ และในห้องคู่จะเห็นคำขอที่ค้างอยู่กับคนนั้น", "Press Send to chat on a transfer, return, adjustment or count, or press + in a chat and pick a request.\nThe card always shows the latest status, and a one-to-one chat shows what is waiting on that person.", "在调拨、退货、库存调整或盘点页面点「发送到聊天」，或在聊天中点 + 选择申请。\n卡片始终显示最新状态；单聊中可看到对方待处理的申请。"],
        tip: ["ส่งการ์ดให้คนที่ไม่มีสิทธิ์ เขาจะไม่เห็นรายละเอียดและอนุมัติไม่ได้", "Someone without permission cannot see the details or approve.", "没有权限的人看不到详情，也无法审批。"],
      },
      {
        title: ["ส่งไฟล์และข้อมูลจากชีต", "Send files and sheet data", "发送文件和表格数据"],
        body: ["ในห้องแชท กด + หรือลากไฟล์มาวาง\nเลือก \"จากชีตงาน\" แล้วส่งได้ 2 แบบ: ทั้งไฟล์ (คนรับเปิดชีตจริง) หรือเลือกเฉพาะคอลัมน์และแถว (ส่งค่า ณ ตอนนั้น)", "In a chat press + or drop a file.\nChoose From a sheet, then send either the whole file (they open the live sheet) or only chosen columns and rows (values at that moment).", "在聊天中点 + 或拖入文件。\n选择「来自工作表」，可发送整个文件（对方打开实时工作表），或仅发送所选列和行（当时的值）。"],
        tip: ["ก่อนส่งข้อมูลจากชีต ดูตัวอย่างและจำนวนแถวด้านล่างก่อนเสมอ คนรับเปิดดูได้แม้ไม่มีสิทธิ์ในชีต", "Check the preview and row count before sending: recipients can read it even without access to the sheet.", "发送前请查看预览和行数：对方即使没有工作表权限也能查看。"],
      },
      {
        title: ["ตั้งรูป ชื่อ และรายละเอียดกลุ่ม", "Set the group's photo, name and description", "设置群头像、名称和简介"],
        body: ["เปิดกลุ่มแล้วกดชื่อกลุ่มด้านบน กดรูปกล้องเพื่อเลือกรูปจากเครื่อง หรือใช้อีโมจิกับสี กดดินสอเพื่อเปลี่ยนชื่อหรือรายละเอียด\nตอนสร้างกลุ่มใหม่ กดวงกลมหน้าช่องชื่อเพื่อตั้งรูปได้เลย", "Open the group and press its name at the top. Press the camera to choose a photo, or use an emoji and colour. Press the pencil to change the name or description.\nWhen creating a group, press the circle beside the name to set its photo.", "打开群组并点击顶部群名。点击相机选择图片，或使用表情和颜色；点击铅笔修改名称或简介。\n新建群组时，点击名称旁的圆形即可设置头像。"],
        tip: ["ปกติแก้ได้เฉพาะผู้ดูแลกลุ่ม เปิดให้ทุกคนแก้ได้ที่ \"ใครทำอะไรได้บ้าง\"", "Only group admins can edit by default. Allow everyone under Who can do what.", "默认仅群管理员可修改，可在「成员权限」中开放给所有人。"],
      },
      {
        title: ["ผู้ดูแลกลุ่มและกติกา", "Group admins and rules", "群管理员与规则"],
        body: ["ในข้อมูลกลุ่ม กด … ท้ายชื่อสมาชิกเพื่อตั้งเป็นผู้ดูแลหรือนำออก มีผู้ดูแลได้หลายคน\nที่ \"ใครทำอะไรได้บ้าง\" ตั้งได้ว่าใครแก้กลุ่ม เพิ่มสมาชิก และส่งข้อความได้", "In group info, press … beside a member to make them an admin or remove them. A group can have several admins.\nUnder Who can do what, choose who may edit the group, add members and send messages.", "在群信息中点击成员旁的 … 可设为管理员或移出，群组可有多位管理员。\n在「成员权限」中设置谁可以修改群信息、添加成员和发送消息。"],
        tip: ["ตั้ง \"ส่งข้อความ\" เป็นเฉพาะผู้ดูแล จะกลายเป็นกลุ่มประกาศ คนอื่นอ่านและกดอีโมจิได้", "Set Send messages to Admins only for an announcement group. Others can still read and react.", "将「发送消息」设为仅管理员即成为公告群，其他人仍可阅读和回应表情。"],
      },
      {
        title: ["ดูโปรไฟล์ของเพื่อนร่วมงาน", "See a colleague's profile", "查看同事资料"],
        body: ["กดที่รูปหรือชื่อของคนในห้องแชท จะเห็นตำแหน่ง แผนก หัวหน้า ลูกทีม และสาขาที่ประจำ\nกดชื่อหัวหน้าหรือลูกทีมเพื่อดูคนนั้นต่อ หรือกด \"ส่งข้อความ\" เพื่อเริ่มคุย", "Press someone's photo or name in a chat to see their title, department, manager, reports and branch.\nPress the manager or a report to open their profile, or press Message to start a chat.", "在聊天中点击头像或姓名，可查看职位、部门、上级、下属和所在门店。\n点击上级或下属可继续查看，点击「发消息」即可开始聊天。"],
        tip: ["ตำแหน่ง แผนก และหัวหน้ามาจาก Feishu ถ้าไม่ตรงให้แก้ที่ Feishu ส่วนสาขาแก้ที่หน้าพนักงาน", "Title, department and manager come from Feishu, so correct them there. Branches are set on the Employees page.", "职位、部门和上级来自飞书，如有误请在飞书修改；门店在员工页面设置。"],
      },
      {
        target: "chat-translate",
        title: ["แปลภาษา ไทย อังกฤษ จีน", "Translate Thai, English and Chinese", "泰、英、中翻译"],
        body: ["ข้อความของคนอื่นที่เป็นคนละภาษากับคุณ กด \"แปล\" ใต้ข้อความได้เลย\nจะส่งเป็นอีกภาษา ให้พิมพ์ แล้วกดปุ่มแปลภาษาข้างช่องพิมพ์และเลือกภาษา ตรวจคำแปลก่อนกดส่ง", "Press Translate under a message written in another language.\nTo send in another language, type your message, press the translate button beside the box and pick a language. Check the result, then send.", "点击外语消息下方的「翻译」即可查看译文。\n要用其他语言发送：先输入内容，点击输入框旁的翻译按钮并选择语言，确认译文后再发送。"],
        tip: ["ตั้งให้แปลอัตโนมัติแยกแต่ละห้องได้ ข้อความที่แปลส่งให้บริการ AI ภายนอก จึงควรเลี่ยงข้อมูลลับ", "Automatic translation can be set per chat. Text goes to an outside AI service, so avoid confidential details.", "可按聊天单独设置自动翻译。内容会交由外部 AI 服务处理，请避免机密信息。"],
      },
      {
        target: "chat-emoji",
        title: ["ส่งอีโมจิและสติกเกอร์", "Send emoji and stickers", "发送表情和贴纸"],
        body: ["กดรูปหน้ายิ้มข้างช่องพิมพ์ เลือกอีโมจิเพื่อใส่ในข้อความ ส่งอีโมจิล้วน 1–3 ตัวจะแสดงตัวใหญ่\nแท็บ \"สติกเกอร์\" กด \"เพิ่มรูป\" เพื่อทำรูปของคุณเป็นสติกเกอร์ แล้วกดที่ตัวนั้นเพื่อส่งทันที", "Press the smiley beside the message box and pick emoji to add to your message. One to three emoji on their own appear large.\nIn the Stickers tab, press Add to turn your images into stickers, then press one to send it.", "点击输入框旁的笑脸，选择表情加入消息；单独发送 1–3 个表情会放大显示。\n在「贴纸」标签中点击「添加」可将图片制成贴纸，点击贴纸即可发送。"],
        tip: ["เห็นสติกเกอร์หรือรูปที่ชอบในแชท กด … ที่ข้อความแล้วเลือกเก็บเป็นสติกเกอร์ได้ เก็บได้สูงสุด 60 ตัว", "To keep a sticker or photo from a chat, press … on the message and save it. You can keep up to 60.", "看到喜欢的贴纸或图片，点击消息的 … 即可收藏，最多 60 个。"],
      },
      {
        target: "chat-me",
        open: ["chat-open"],
        title: ["แก้ไขโปรไฟล์ของฉัน", "Edit my profile", "编辑我的资料"],
        body: ["กดรูปของคุณที่มุมบนของแชท แล้วกด \"แก้ไขโปรไฟล์\" เปลี่ยนรูป ชื่อเล่น และเบอร์ติดต่อได้\nอยากกลับไปใช้รูปเดิม กด \"ใช้รูปจาก Feishu\"", "Press your photo at the top of chat, then Edit profile to change your photo, nickname and contact number.\nTo go back to your original photo, press Use my Feishu photo.", "点击聊天顶部您的头像，再点「编辑资料」，可更改头像、昵称和联系电话。\n如需恢复原头像，点击「使用飞书头像」。"],
        tip: ["เพื่อนร่วมงานที่เปิดดูโปรไฟล์จะเห็นเบอร์ที่กรอก", "Colleagues who open your profile can see the number you enter.", "打开您资料的同事可以看到您填写的号码。"],
      },
      {
        target: "chat-resize",
        open: ["chat-open"],
        title: ["ปรับขนาดและย้ายหน้าต่างแชท", "Resize and move the chat window", "调整和移动聊天窗口"],
        body: ["ลากขอบหรือมุมเพื่อขยาย ลากที่ว่างบนแถบหัวเพื่อย้าย ถ้ากว้างพอจะเห็นรายการห้องคู่กับข้อความ\nลากเส้นกลางเพื่อแบ่งพื้นที่ และดับเบิลคลิกที่ขอบเพื่อกลับขนาดเดิม", "Drag an edge or corner to resize, or an empty part of the header to move. When wide enough, the chat list appears beside the messages.\nDrag the middle line to share the space, and double-click an edge to reset.", "拖动边缘或角可调整大小，拖动标题栏空白处可移动。足够宽时，聊天列表会与消息并排显示。\n拖动中间的线可分配空间，双击边缘恢复默认大小。"],
        tip: ["ขนาดและตำแหน่งจำไว้ในเครื่องนี้ บนมือถือแชทเต็มจอเสมอ", "Size and position are remembered on this device. On phones, chat is always full screen.", "大小和位置会保存在本设备上，手机上聊天始终全屏。"],
      },
      {
        target: "chat-sound",
        open: ["chat-open"],
        title: ["ตั้งค่าแจ้งเตือนและเสียง", "Notifications and sound", "通知与提示音"],
        body: ["กดรูปกระดิ่งเพื่อเลือกว่าจะให้เด้งในแอป แจ้งเตือนของเครื่อง หรือซ่อนเนื้อหาข้อความ แล้วปรับเสียงได้ที่เดียวกัน\nคำขออนุมัติมีเสียงเคาะนำหน้า ฟังแล้วรู้ว่าเป็นเรื่องที่ต้องอนุมัติ", "Press the bell to choose in-app pop-ups, desktop notifications or hidden message text. Sound settings are there too.\nApproval requests start with a knock, so you can tell them apart.", "点击铃铛图标可设置应用内弹出、系统通知或隐藏消息内容，提示音也在此设置。\n审批申请以敲击声开头，便于区分。"],
        tip: ["ตั้งค่าแยกแต่ละเครื่อง และต้องแตะหน้าเว็บก่อนหนึ่งครั้งเสียงจึงดัง", "Settings are per device, and you need to click the page once before sound can play.", "设置仅对本设备生效，需先点击页面一次才能播放声音。"],
      },
      {
        target: "chat-full",
        open: ["chat-open"],
        title: ["หน้าแชทเต็มจอ", "Full chat page", "完整聊天页"],
        body: ["กดไอคอนนี้หรือเมนู \"แชท\" เพื่อเปิดหน้าเต็ม เห็นรายการห้อง ข้อความ และคลังพร้อมกัน", "Press this icon or the Chat menu to see the chat list, messages and library side by side.", "点击此图标或「聊天」菜单，可同时查看聊天列表、消息和资料库。"],
      },
      {
        title: ["ปักหมุดและลบแชท", "Pin and delete chats", "置顶与删除聊天"],
        body: ["กด ... ที่ห้อง (หรือคลิกขวา) แล้วเลือกปักหมุด ได้สูงสุด 5 ห้อง ห้องอื่นพับไว้ใต้ \"แชทอื่น\" ห้องที่มีข้อความใหม่ยังโผล่ให้เห็น\n\"ลบแชท\" ลบเฉพาะฝั่งคุณ อีกฝ่ายยังเห็นประวัติ", "Press ... on a chat (or right-click) to pin it, up to 5. The rest fold under Other chats; chats with new messages stay visible.\nDelete chat removes only your copy; others keep the history.", "在聊天上点 …（或右键）可置顶，最多 5 个。其余折叠在「其他聊天」下，有新消息的仍会显示。\n「删除聊天」仅删除您这边的记录，对方仍可查看。"],
      },
      {
        title: ["คลังรูป ไฟล์ และปฏิทิน", "Library and calendar", "资料库与日历"],
        body: ["ในห้องแชท กดรูปโฟลเดอร์เพื่อดูรูป ไฟล์ ชีต ลิงก์ และคำขอที่เคยส่ง พร้อมชื่อคนส่งและเวลา\nกดรูปปฏิทินแล้วเลือกวันที่มีแถบสี เพื่อย้อนไปข้อความแรกของวันนั้น", "In a chat, press the folder to see every photo, file, sheet, link and request, with sender and time.\nPress the calendar and pick a marked day to jump to its first message.", "在聊天中点击文件夹，可查看发送过的图片、文件、表格、链接和申请，以及发送人和时间。\n点击日历并选择有标记的日期，可跳转到当天第一条消息。"],
      },
      {
        title: ["ทำอะไรกับข้อความได้บ้าง", "What you can do with a message", "消息操作"],
        body: ["กด ... ข้างข้อความ: กดอีโมจิ ส่งต่อ บันทึกไว้ดูทีหลัง ปักหมุดให้ทั้งห้องเห็น\n\"ลบเฉพาะฉัน\" ซ่อนจากฝั่งคุณ ส่วน \"ยกเลิกข้อความ\" เอาออกจากทุกคน (เฉพาะข้อความของคุณ)", "Press ... beside a message to react, forward, save for later or pin it for everyone.\nDelete for me hides it on your side; Unsend removes it for everyone (your own messages only).", "点消息旁的 … 可添加表情、转发、收藏或置顶给所有人。\n「仅为我删除」只在您这边隐藏；「撤回」对所有人生效（仅限自己的消息）。"],
      },
      {
        title: ["เน็ตหลุดข้อความไม่หาย", "Messages survive a lost connection", "断网时消息不会丢失"],
        body: ["ถ้าเน็ตหลุด ข้อความจะขึ้น \"รอส่ง\" และส่งเองเมื่อกลับมาออนไลน์\nกด ... ข้างข้อความของตัวเองเพื่อแก้ไขหรือยกเลิก ระบบเก็บต้นฉบับไว้เพื่อตรวจสอบย้อนหลัง", "If the connection drops, the message shows Waiting to send and goes out when you are back online.\nPress ... beside your own message to edit or unsend it. The original is kept for auditing.", "断网时消息显示「等待发送」，恢复后自动发送。\n点自己消息旁的 … 可编辑或撤回，系统会保留原文以备审计。"],
        tip: ["เลขบิลที่พิมพ์ในแชทกดเปิดบิลได้จากหลังบ้าน", "Bill numbers typed in chat open the bill when clicked in the back office.", "在后台，聊天中的单号可点击打开单据。"],
      },
    ],
  },
];
