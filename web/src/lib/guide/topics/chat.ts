import type { GuideTopic } from "../types";

// แชทกับเพื่อนร่วมงาน (0179) — ปุ่มบนแถบด้านบนทั้งหลังบ้านและหน้าร้าน
export const CHAT: GuideTopic[] = [
  {
    id: "team-chat",
    group: "basic",
    title: ["แชทกับเพื่อนร่วมงาน", "Chat with colleagues", "与同事聊天"],
    summary: ["คุยตัวต่อตัวหรือเป็นกลุ่ม ส่งไฟล์และข้อมูลจากชีต และอนุมัติคำขอได้ในแชท", "Talk one-to-one or in groups, send files and sheet data, and approve requests in chat", "单聊或群聊，发送文件和表格数据，并可在聊天中审批"],
    pages: ["/admin"],
    start: "/admin",
    minutes: 3,
    perm: "chat.use",
    steps: [
      {
        target: "chat-open",
        title: ["ปุ่มแชท", "Chat button", "聊天按钮"],
        body: ["กดไอคอนข้อความบนแถบด้านบน แชทจะลอยอยู่มุมขวา ทำงานหน้าเดิมต่อได้\nตัวเลขสีแดงคือจำนวนข้อความที่ยังไม่อ่าน", "Press the message icon in the top bar. Chat floats at the right so you can keep working.\nThe red number is your unread messages.", "点击顶部栏的消息图标，聊天窗口浮在右侧，不影响当前工作。\n红色数字为未读消息数。"],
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
        title: ["เน็ตหลุดข้อความไม่หาย", "Messages survive a lost connection", "断网时消息不会丢失"],
        body: ["ถ้าเน็ตหลุด ข้อความจะขึ้น \"รอส่ง\" และส่งเองเมื่อกลับมาออนไลน์\nกด ... ข้างข้อความของตัวเองเพื่อแก้ไขหรือยกเลิก ระบบเก็บต้นฉบับไว้เพื่อตรวจสอบย้อนหลัง", "If the connection drops, the message shows Waiting to send and goes out when you are back online.\nPress ... beside your own message to edit or unsend it. The original is kept for auditing.", "断网时消息显示「等待发送」，恢复后自动发送。\n点自己消息旁的 … 可编辑或撤回，系统会保留原文以备审计。"],
        tip: ["เลขบิลที่พิมพ์ในแชทกดเปิดบิลได้จากหลังบ้าน", "Bill numbers typed in chat open the bill when clicked in the back office.", "在后台，聊天中的单号可点击打开单据。"],
      },
    ],
  },
];
