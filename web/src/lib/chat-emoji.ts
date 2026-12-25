// ชุดอีโมจิของแชท (ใช้ฟอนต์อีโมจิของเครื่อง ไม่โหลดรูป)
export const EMOJI: { key: string; icon: string; label: [string, string, string]; list: string[] }[] = ([
  ["face", "😀", ["หน้าตา", "Faces", "表情"], "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 🤗 🤭 🤫 🤔 🫡 🤐 😐 😶 😏 😒 🙄 😬 😌 😔 😴 🤤 😷 🤒 🤧 🥵 🥶 😵 🤯 🥳 😎 🤓 😕 😟 🙁 😮 😲 🥺 😨 😥 😢 😭 😱 😓 😩 😫 🥱 😤 😡 😠 💀 🤡 👻 🤖 😺 🙈 🙉 🙊"],
  ["hand", "👍", ["มือและคน", "People", "手势与人物"], "👍 👎 👌 ✌️ 🤞 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 👏 🙌 🫶 🤝 🙏 💪 ✍️ 👀 🧠 🙋 🙆 🙅 🤷 🤦 🙇 💁 🏃 🚶 💃 🕺 👨‍💻 👩‍💻 👷 👮 🧑‍🔧 🧑‍🍳 👶 👪"],
  ["love", "❤️", ["หัวใจและฉลอง", "Hearts and party", "爱心与庆祝"], "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💕 💖 💯 ✨ ⭐ 🌟 🔥 💥 🎉 🎊 🎁 🎂 🎈 🏆 🥇 🥈 🥉 👑 💐 🌹 🌸 🌻 🍀 🌈 ☀️ 🌙 ⚡ ☔ ❄️"],
  ["work", "🛒", ["งานและร้าน", "Work and store", "工作与门店"], "🏬 🏪 🛒 🛍️ 📦 🚚 🚗 🏍️ ✈️ 💰 💵 💳 🧾 📊 📈 📉 📋 📝 📌 📎 📁 📅 ⏰ ⏳ 📞 📱 💻 🖨️ 📷 🎧 🔋 🔌 🤖 🧹 🧽 💡 🔧 🛠️ 🔑 🔒 📣 🔔 🎯 🚀"],
  ["food", "☕", ["อาหาร", "Food", "食物"], "☕ 🧋 🍵 🥤 💧 🍺 🥂 🍚 🍜 🍲 🍛 🍣 🍕 🍔 🍟 🍗 🥗 🥪 🍞 🥚 🍎 🍌 🍉 🍇 🍓 🥭 🍍 🥥 🌶️ 🍰 🍩 🍪 🍫 🍦"],
  ["sign", "✅", ["สัญลักษณ์", "Symbols", "符号"], "✅ ☑️ ❌ ⭕ ❗ ❓ ⚠️ 🚫 ⛔ 🆕 🆗 🆘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ ➡️ ⬅️ ⬆️ ⬇️ 🔄 ➕ ➖ 💬 💤 🔍 🕐 🐶 🐱 🐼 🐷 🐸 🐵 🐥 🦄"],
] as [string, string, [string, string, string], string][]).map(([key, icon, label, l]) => ({ key, icon, label, list: l.split(" ") }));

/** ข้อความที่มีแต่อีโมจิ 1–3 ตัว → แสดงตัวใหญ่ */
export function jumbo(body: string): boolean {
  const s = body.replace(/\s+/g, ""); if (!s || s.length > 40 || !/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\ufe0f|\u200d)+$/u.test(s)) return false;
  return [...new Intl.Segmenter().segment(s)].length <= 3;
}
