import type { QuizBank } from "./types";

export const BANK: QuizBank = {
  "team-chat": [
    { q: ["คุณเป็นคนนับสต๊อกเอง แล้วผลนับขึ้นรออนุมัติ ใครอนุมัติได้", "You did the stock count yourself and it is waiting for approval. Who can approve it?", "您亲自盘点的结果正在等待审批，谁可以批准？"],
      choices: [["คุณเอง ผ่านแชท", "You, in chat", "您本人，通过聊天"], ["ใครก็ได้ในห้องแชท", "Anyone in the chat", "聊天中的任何人"], ["คนอื่นที่มีสิทธิ์อนุมัติของสาขานั้น", "Someone else who may approve for that branch", "拥有该门店审批权限的其他人"], ["ไม่ต้องอนุมัติ ระบบปรับให้เอง", "No one; it applies by itself", "无需审批，系统自动调整"]],
      answer: 2, explain: ["คนนับอนุมัติผลนับของตัวเองไม่ได้ ส่งการ์ดคำขอเข้าแชทให้ผู้อนุมัติได้เลย", "Counters cannot approve their own count. Send the request card to an approver in chat.", "盘点人不能批准自己的盘点，可将申请卡片发给审批人。"] },
    { q: ["อยากให้เพื่อนดูแค่ SKU กับจำนวน โดยไม่เห็นคอลัมน์ต้นทุนในชีต ควรส่งแบบไหน", "You want a colleague to see only SKU and quantity, not the cost column. How do you send it?", "只想让同事看到 SKU 和数量，不显示成本列，应如何发送？"],
      choices: [["แนบทั้งไฟล์", "Attach the whole file", "附加整个文件"], ["เลือกเฉพาะคอลัมน์ SKU กับจำนวน", "Send only the SKU and quantity columns", "仅选择 SKU 和数量列"], ["ส่งลิงก์หน้าที่เปิดอยู่", "Send a link to this page", "发送当前页面链接"], ["แชร์ไฟล์ทั้งทีม", "Share the file with the whole team", "与全员共享文件"]],
      answer: 1, explain: ["แบบเลือกคอลัมน์ส่งไปเฉพาะค่าที่เลือก ทั้งไฟล์จะเห็นทุกคอลัมน์", "Column mode sends only what you chose; the whole file shows every column.", "按列发送只包含所选内容；整个文件会显示所有列。"] },
    { q: ["ข้อความขึ้นว่า \"รอส่ง\" ควรทำอย่างไร", "A message shows Waiting to send. What should you do?", "消息显示「等待发送」，应怎么做？"],
      choices: [["พิมพ์ส่งใหม่หลาย ๆ ครั้ง", "Type and send it again several times", "反复重新输入发送"], ["ล้างข้อมูลเบราว์เซอร์", "Clear the browser data", "清除浏览器数据"], ["ปล่อยไว้ ระบบส่งให้เองเมื่อเน็ตกลับมา", "Leave it; it sends when you are back online", "无需操作，联网后自动发送"], ["ออกจากกลุ่มแล้วเข้าใหม่", "Leave the group and rejoin", "退出群组再加入"]],
      answer: 2, explain: ["ข้อความเก็บในเครื่องและส่งเองโดยไม่ซ้ำ การล้างเบราว์เซอร์จะทำให้ข้อความที่ยังไม่ส่งหาย", "It is kept on the device and sent once. Clearing browser data would lose unsent messages.", "消息保存在本机并只发送一次；清除浏览器数据会丢失未发送的消息。"] },
  ],
};
