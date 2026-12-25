import type { QuizBank } from "./types";

export const BANK: QuizBank = {
  "team-chat": [
    { q: ["ในแชทกดดูโปรไฟล์เพื่อนแล้วเห็นหัวหน้าไม่ตรงกับปัจจุบัน ต้องแก้ที่ไหน", "A colleague's profile in chat shows an outdated manager. Where is it corrected?", "聊天中的同事资料显示的上级已过时，应在哪里修改？"],
      choices: [["แก้ในห้องแชท", "In the chat", "在聊天中"], ["ลบแชทแล้วเริ่มใหม่", "Delete the chat and start again", "删除聊天后重新开始"], ["ที่ Feishu", "In Feishu", "在飞书中"], ["ที่หน้าขาย", "On the sales screen", "在销售页面"]],
      answer: 2, explain: ["ตำแหน่ง แผนก และหัวหน้าดึงจาก Feishu ส่วนสาขามาจากทะเบียนพนักงานในแอป", "Title, department and manager come from Feishu; branches come from the app's staff list.", "职位、部门和上级来自飞书；门店来自应用员工档案。"] },
    { q: ["อ่านแชทของสาขาแล้วแต่ยังไม่ว่างตอบ อยากให้ห้องนั้นค้างเตือนไว้ ทำอย่างไร", "You've read a branch's message but can't reply yet. How do you keep it waiting?", "看了门店消息但暂时没空回复，如何让该聊天保持待处理？"],
      choices: [["ปิดแจ้งเตือนห้องนั้น", "Mute the chat", "将聊天静音"], ["กด … แล้วเลือก \"ทำเป็นยังไม่อ่าน\"", "Press … and choose Mark as unread", "点击 … 选择「标为未读」"], ["ลบแชท (ฝั่งฉัน)", "Delete chat (for me)", "删除聊天（仅自己）"]],
      answer: 1, explain: ["ห้องจะนับเป็นห้องที่ค้างจนกว่าจะเปิดอ่านอีกครั้ง และถ้ายังไม่ตอบจะอยู่ในตัวกรอง \"รอฉันตอบ\" ด้วย", "It counts as waiting until you open it again, and stays under To reply until you answer.", "在您再次打开前会计为待处理；未回复时也会出现在「待回复」中。"] },
    { q: ["คุณเป็นคนนับสต๊อกเอง แล้วผลนับขึ้นรออนุมัติ ใครอนุมัติได้", "You did the stock count yourself and it is waiting for approval. Who can approve it?", "您亲自盘点的结果正在等待审批，谁可以批准？"],
      choices: [["คุณเอง ผ่านแชท", "You, in chat", "您本人，通过聊天"], ["ใครก็ได้ในห้องแชท", "Anyone in the chat", "聊天中的任何人"], ["คนอื่นที่มีสิทธิ์อนุมัติของสาขานั้น", "Someone else who may approve for that branch", "拥有该门店审批权限的其他人"], ["ไม่ต้องอนุมัติ ระบบปรับให้เอง", "No one; it applies by itself", "无需审批，系统自动调整"]],
      answer: 2, explain: ["คนนับอนุมัติผลนับของตัวเองไม่ได้ ส่งการ์ดคำขอเข้าแชทให้ผู้อนุมัติได้เลย", "Counters cannot approve their own count. Send the request card to an approver in chat.", "盘点人不能批准自己的盘点，可将申请卡片发给审批人。"] },
    { q: ["อยากให้เพื่อนดูแค่ SKU กับจำนวน โดยไม่เห็นคอลัมน์ต้นทุนในชีต ควรส่งแบบไหน", "You want a colleague to see only SKU and quantity, not the cost column. How do you send it?", "只想让同事看到 SKU 和数量，不显示成本列，应如何发送？"],
      choices: [["แนบทั้งไฟล์", "Attach the whole file", "附加整个文件"], ["เลือกเฉพาะคอลัมน์ SKU กับจำนวน", "Send only the SKU and quantity columns", "仅选择 SKU 和数量列"], ["ส่งลิงก์หน้าที่เปิดอยู่", "Send a link to this page", "发送当前页面链接"], ["แชร์ไฟล์ทั้งทีม", "Share the file with the whole team", "与全员共享文件"]],
      answer: 1, explain: ["แบบเลือกคอลัมน์ส่งไปเฉพาะค่าที่เลือก ทั้งไฟล์จะเห็นทุกคอลัมน์", "Column mode sends only what you chose; the whole file shows every column.", "按列发送只包含所选内容；整个文件会显示所有列。"] },
    { q: ["ข้อความขึ้นว่า \"รอส่ง\" ควรทำอย่างไร", "A message shows Waiting to send. What should you do?", "消息显示「等待发送」，应怎么做？"],
      choices: [["พิมพ์ส่งใหม่หลาย ๆ ครั้ง", "Type and send it again several times", "反复重新输入发送"], ["ล้างข้อมูลเบราว์เซอร์", "Clear the browser data", "清除浏览器数据"], ["ปล่อยไว้ ระบบส่งให้เองเมื่อเน็ตกลับมา", "Leave it; it sends when you are back online", "无需操作，联网后自动发送"], ["ออกจากกลุ่มแล้วเข้าใหม่", "Leave the group and rejoin", "退出群组再加入"]],
      answer: 2, explain: ["ข้อความเก็บในเครื่องและส่งเองโดยไม่ซ้ำ การล้างเบราว์เซอร์จะทำให้ข้อความที่ยังไม่ส่งหาย", "It is kept on the device and sent once. Clearing browser data would lose unsent messages.", "消息保存在本机并只发送一次；清除浏览器数据会丢失未发送的消息。"] },
    { q: ["ส่งข้อความผิดห้อง อยากให้ทุกคนในห้องไม่เห็นข้อความนั้น ต้องเลือกอะไร", "You posted in the wrong chat and want nobody there to see it. What do you choose?", "消息发错聊天，想让所有人都看不到，应选择什么？"],
      choices: [["ยกเลิกข้อความ (ทุกคน)", "Unsend for everyone", "撤回（所有人）"], ["ลบเฉพาะฉัน", "Delete for me", "仅为我删除"], ["ลบแชท (ฝั่งฉัน)", "Delete chat (for me)", "删除聊天（仅自己）"], ["ปิดแจ้งเตือนห้องนี้", "Mute the chat", "静音该聊天"]],
      answer: 0, explain: ["\"ลบเฉพาะฉัน\" และ \"ลบแชท\" ซ่อนแค่ฝั่งคุณ คนอื่นยังเห็น", "Delete for me and Delete chat only hide it on your side; others still see it.", "「仅为我删除」和「删除聊天」只在您这边隐藏，其他人仍能看到。"] },
    { q: ["อยากหารูปที่เพื่อนส่งเมื่อเดือนก่อน แต่จำข้อความไม่ได้ วิธีไหนเร็วที่สุด", "You need a photo a colleague sent last month but don't remember the text. What is fastest?", "想找同事上个月发的图片，但不记得内容，最快的方法是？"],
      choices: [["เลื่อนขึ้นไปเรื่อย ๆ", "Keep scrolling up", "一直向上滚动"], ["ขอให้ส่งใหม่", "Ask them to resend", "请对方重发"], ["เปิดคลังของห้อง ดูรูปเรียงตามวันที่", "Open the chat library, sorted by date", "打开聊天资料库，按日期查看"], ["ปักหมุดห้องนั้น", "Pin the chat", "置顶该聊天"]],
      answer: 2, explain: ["คลังแยกรูป ไฟล์ ชีต และบอกคนส่งกับเวลา กดเวลาใต้รูปเพื่อไปที่ข้อความ", "The library separates photos, files and sheets with sender and time. Press the time to go to the message.", "资料库按图片、文件、表格分类并显示发送人和时间，点击时间可跳转到消息。"] },
  ],
};
