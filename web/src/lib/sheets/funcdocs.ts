// =====================================================================
// ชีตงาน — คำอธิบายฟังก์ชัน (ช่วยเติมสูตร + คำใบ้ลำดับอาร์กิวเมนต์ + คลังฟังก์ชัน) · 3 ภาษา
//   args = รายชื่ออาร์กิวเมนต์ ([ ] = ใส่หรือไม่ก็ได้ · … = ใส่ได้หลายตัว)
// =====================================================================
export type FnCat = "math" | "stat" | "logic" | "text" | "date" | "lookup" | "info";
export type FnDoc = { cat: FnCat; args: string[]; th: string; en: string; zh: string; ex?: string };
const d = (cat: FnCat, args: string, th: string, en: string, zh: string, ex?: string): FnDoc => ({ cat, args: args ? args.split("|") : [], th, en, zh, ex });

export const FN_DOCS: Record<string, FnDoc> = {
  // ── คณิต ──
  SUM: d("math", "number1|[number2]|…", "รวมตัวเลข", "Adds numbers", "求和", "=SUM(B2:B10)"),
  AVERAGE: d("stat", "number1|[number2]|…", "ค่าเฉลี่ย", "Average of numbers", "平均值", "=AVERAGE(B2:B10)"),
  MIN: d("stat", "number1|[number2]|…", "ค่าน้อยสุด", "Smallest value", "最小值"),
  MAX: d("stat", "number1|[number2]|…", "ค่ามากสุด", "Largest value", "最大值"),
  COUNT: d("stat", "value1|[value2]|…", "นับช่องที่เป็นตัวเลข", "Counts numeric cells", "计数（数字）"),
  COUNTA: d("stat", "value1|[value2]|…", "นับช่องที่ไม่ว่าง", "Counts non-empty cells", "计数（非空）"),
  COUNTBLANK: d("stat", "range", "นับช่องว่าง", "Counts empty cells", "计数（空白）"),
  PRODUCT: d("math", "number1|[number2]|…", "คูณตัวเลขทั้งหมด", "Multiplies numbers", "乘积"),
  ROUND: d("math", "number|digits", "ปัดเศษตามจำนวนทศนิยม", "Rounds to digits", "四舍五入", "=ROUND(C2*1.07,2)"),
  ROUNDUP: d("math", "number|digits", "ปัดขึ้น", "Rounds away from zero", "向上舍入"),
  ROUNDDOWN: d("math", "number|digits", "ปัดลง", "Rounds toward zero", "向下舍入"),
  ABS: d("math", "number", "ค่าสัมบูรณ์ (ไม่ติดลบ)", "Absolute value", "绝对值"),
  INT: d("math", "number", "ปัดลงเป็นจำนวนเต็ม", "Rounds down to an integer", "取整"),
  MOD: d("math", "number|divisor", "เศษจากการหาร", "Remainder after division", "取余"),
  SQRT: d("math", "number", "รากที่สอง", "Square root", "平方根"),
  POWER: d("math", "number|power", "ยกกำลัง", "Raises to a power", "乘幂"),
  SUBTOTAL: d("math", "function_num|ref1|[ref2]|…", "ผลรวมย่อยไม่นับแถวที่ถูกกรอง (1-11 · 101-111 ไม่นับแถวที่ซ่อนด้วย) เช่น 9=SUM 1=AVERAGE", "Subtotal that skips filtered rows (1-11; 101-111 also skip hidden rows), e.g. 9=SUM 1=AVERAGE", "分类汇总，忽略筛选掉的行（1-11；101-111 也忽略隐藏行）", "=SUBTOTAL(9,C2:C100)"),
  SUMPRODUCT: d("math", "array1|[array2]|…", "คูณทีละคู่แล้วรวม", "Sum of products", "乘积之和", "=SUMPRODUCT(B2:B9,C2:C9)"),
  TRUNC: d("math", "number|[digits]", "ตัดทศนิยมทิ้ง", "Truncates decimals", "截尾取整"),
  CEILING: d("math", "number|[significance]", "ปัดขึ้นเป็นพหุคูณ", "Rounds up to a multiple", "向上舍入到倍数"),
  FLOOR: d("math", "number|[significance]", "ปัดลงเป็นพหุคูณ", "Rounds down to a multiple", "向下舍入到倍数"),
  MROUND: d("math", "number|multiple", "ปัดเป็นพหุคูณที่ใกล้สุด", "Rounds to the nearest multiple", "舍入到最接近的倍数"),
  QUOTIENT: d("math", "numerator|denominator", "ผลหารจำนวนเต็ม", "Integer part of a division", "整除"),
  SIGN: d("math", "number", "เครื่องหมาย (1, 0, -1)", "Sign of a number", "符号"),
  EVEN: d("math", "number", "ปัดขึ้นเป็นเลขคู่", "Rounds up to even", "向上取偶数"), ODD: d("math", "number", "ปัดขึ้นเป็นเลขคี่", "Rounds up to odd", "向上取奇数"),
  PI: d("math", "", "ค่า π", "The value of π", "圆周率"), EXP: d("math", "number", "e ยกกำลัง", "e raised to a power", "e 的乘幂"),
  LN: d("math", "number", "ลอการิทึมธรรมชาติ", "Natural logarithm", "自然对数"), LOG: d("math", "number|[base]", "ลอการิทึม", "Logarithm", "对数"), LOG10: d("math", "number", "ลอการิทึมฐาน 10", "Base-10 logarithm", "常用对数"),
  RAND: d("math", "", "สุ่มเลข 0–1", "Random number 0–1", "随机数"), RANDBETWEEN: d("math", "bottom|top", "สุ่มจำนวนเต็มในช่วง", "Random integer in a range", "区间随机整数"),
  // ── สถิติ / เงื่อนไข ──
  SUMIF: d("stat", "range|criteria|[sum_range]", "รวมเฉพาะที่ตรงเงื่อนไข (รองรับ * ? > < <>)", "Sum where a condition matches (supports * ? > < <>)", "条件求和", '=SUMIF(A:A,"BKK*",D:D)'),
  SUMIFS: d("stat", "sum_range|criteria_range1|criteria1|…", "รวมที่ตรงหลายเงื่อนไข", "Sum with multiple conditions", "多条件求和", '=SUMIFS(D:D,A:A,"BKK",C:C,">0")'),
  COUNTIF: d("stat", "range|criteria", "นับที่ตรงเงื่อนไข", "Count where a condition matches", "条件计数", '=COUNTIF(C:C,">0")'),
  COUNTIFS: d("stat", "criteria_range1|criteria1|…", "นับที่ตรงหลายเงื่อนไข", "Count with multiple conditions", "多条件计数"),
  AVERAGEIF: d("stat", "range|criteria|[average_range]", "เฉลี่ยเฉพาะที่ตรงเงื่อนไข", "Average where a condition matches", "条件平均"),
  AVERAGEIFS: d("stat", "average_range|criteria_range1|criteria1|…", "เฉลี่ยที่ตรงหลายเงื่อนไข", "Average with multiple conditions", "多条件平均"),
  MAXIFS: d("stat", "max_range|criteria_range1|criteria1|…", "ค่ามากสุดที่ตรงเงื่อนไข", "Max with conditions", "条件最大值"),
  MINIFS: d("stat", "min_range|criteria_range1|criteria1|…", "ค่าน้อยสุดที่ตรงเงื่อนไข", "Min with conditions", "条件最小值"),
  MEDIAN: d("stat", "number1|[number2]|…", "ค่ามัธยฐาน", "Median", "中位数"),
  LARGE: d("stat", "array|k", "ค่ามากอันดับที่ k", "k-th largest value", "第 k 大值"), SMALL: d("stat", "array|k", "ค่าน้อยอันดับที่ k", "k-th smallest value", "第 k 小值"),
  RANK: d("stat", "number|ref|[order]", "ลำดับที่ของค่าในรายการ", "Rank of a number in a list", "排名"),
  STDEV: d("stat", "number1|[number2]|…", "ส่วนเบี่ยงเบนมาตรฐาน (ตัวอย่าง)", "Standard deviation (sample)", "标准差（样本）"),
  STDEVP: d("stat", "number1|[number2]|…", "ส่วนเบี่ยงเบนมาตรฐาน (ประชากร)", "Standard deviation (population)", "标准差（总体）"),
  VAR: d("stat", "number1|[number2]|…", "ความแปรปรวน (ตัวอย่าง)", "Variance (sample)", "方差（样本）"), VARP: d("stat", "number1|[number2]|…", "ความแปรปรวน (ประชากร)", "Variance (population)", "方差（总体）"),
  // ── ตรรกะ ──
  IF: d("logic", "logical_test|value_if_true|[value_if_false]", "ถ้าเงื่อนไขจริงได้ค่าแรก ไม่จริงได้ค่าที่สอง", "Returns one value if true, another if false", "条件判断", '=IF(D2>=1000,"ผ่าน","ไม่ผ่าน")'),
  IFS: d("logic", "test1|value1|[test2]|[value2]|…", "ตรวจหลายเงื่อนไขตามลำดับ", "Checks several conditions in order", "多条件判断", '=IFS(A2>=80,"A",A2>=70,"B",TRUE,"C")'),
  AND: d("logic", "logical1|[logical2]|…", "จริงเมื่อทุกข้อจริง", "TRUE if all are true", "全部为真"),
  OR: d("logic", "logical1|[logical2]|…", "จริงเมื่อมีข้อใดจริง", "TRUE if any is true", "任一为真"),
  NOT: d("logic", "logical", "กลับค่าจริง/เท็จ", "Reverses TRUE/FALSE", "取反"),
  XOR: d("logic", "logical1|[logical2]|…", "จริงเมื่อจำนวนข้อที่จริงเป็นเลขคี่", "Exclusive OR", "异或"),
  IFERROR: d("logic", "value|value_if_error", "ถ้าผิดพลาด (#N/A ฯลฯ) ใช้ค่าสำรอง", "Fallback value if there is an error", "出错时返回", '=IFERROR(VLOOKUP(A2,Sheet2!A:C,3,FALSE),"-")'),
  IFNA: d("logic", "value|value_if_na", "ถ้าได้ #N/A ใช้ค่าสำรอง", "Fallback value for #N/A only", "为 #N/A 时返回"),
  SWITCH: d("logic", "expression|value1|result1|…|[default]", "เลือกผลตามค่าที่ตรง", "Picks a result matching a value", "按值选择结果"),
  CHOOSE: d("lookup", "index|value1|[value2]|…", "เลือกค่าตามลำดับที่", "Picks a value by position", "按序号选择"),
  // ── ค้นหา / อ้างอิง ──
  VLOOKUP: d("lookup", "lookup_value|table|col_index|[exact=FALSE]", "ค้นหาในคอลัมน์แรกแล้วคืนค่าคอลัมน์ที่ระบุ (FALSE = ตรงทุกตัว)", "Looks down the first column and returns a column (FALSE = exact)", "纵向查找", "=VLOOKUP(A2,Sheet2!A:C,3,FALSE)"),
  HLOOKUP: d("lookup", "lookup_value|table|row_index|[exact=FALSE]", "ค้นหาในแถวแรกแล้วคืนค่าแถวที่ระบุ", "Looks across the first row and returns a row", "横向查找"),
  XLOOKUP: d("lookup", "lookup_value|lookup_array|return_array|[if_not_found]|[match_mode]|[search_mode]", "ค้นหาแบบใหม่ (ตรงทุกตัวเป็นค่าเริ่มต้น · ใส่ค่าเมื่อไม่พบได้)", "Modern lookup (exact by default, optional not-found value)", "新式查找", '=XLOOKUP(A2,Sheet2!A:A,Sheet2!C:C,"ไม่พบ")'),
  XMATCH: d("lookup", "lookup_value|lookup_array|[match_mode]|[search_mode]", "ลำดับที่ของค่า (แบบใหม่)", "Position of a value (modern)", "新式匹配"),
  LOOKUP: d("lookup", "lookup_value|lookup_vector|[result_vector]", "ค้นหาแบบประมาณ (ข้อมูลต้องเรียง)", "Approximate lookup in sorted data", "查找（近似）"),
  INDEX: d("lookup", "array|row_num|[column_num]", "ค่าในตำแหน่งแถว/คอลัมน์ของช่วง", "Value at a row/column of a range", "按位置取值", "=INDEX(B2:D9,MATCH(G2,A2:A9,0),2)"),
  MATCH: d("lookup", "lookup_value|lookup_array|[match_type]", "ลำดับที่ของค่าในช่วง (0 = ตรงทุกตัว)", "Position of a value (0 = exact)", "匹配位置"),
  ROW: d("lookup", "[reference]", "เลขแถว", "Row number", "行号"), COLUMN: d("lookup", "[reference]", "เลขคอลัมน์", "Column number", "列号"),
  ROWS: d("lookup", "array", "จำนวนแถวของช่วง", "Number of rows in a range", "行数"), COLUMNS: d("lookup", "array", "จำนวนคอลัมน์ของช่วง", "Number of columns in a range", "列数"),
  // ── ข้อความ ──
  LEFT: d("text", "text|[num_chars]", "ตัวอักษรจากซ้าย", "Characters from the left", "左取"), RIGHT: d("text", "text|[num_chars]", "ตัวอักษรจากขวา", "Characters from the right", "右取"),
  MID: d("text", "text|start_num|num_chars", "ตัวอักษรจากตรงกลาง", "Characters from the middle", "中间取"),
  LEN: d("text", "text", "ความยาวข้อความ", "Length of text", "文本长度"),
  TRIM: d("text", "text", "ตัดช่องว่างหน้า/หลัง/ซ้ำ", "Removes extra spaces", "去除多余空格"),
  CLEAN: d("text", "text", "ลบอักขระที่พิมพ์ไม่ได้", "Removes non-printable characters", "删除非打印字符"),
  UPPER: d("text", "text", "ตัวพิมพ์ใหญ่", "Upper case", "大写"), LOWER: d("text", "text", "ตัวพิมพ์เล็ก", "Lower case", "小写"),
  PROPER: d("text", "text", "ขึ้นต้นคำด้วยตัวใหญ่", "Capitalises each word", "首字母大写"),
  CONCAT: d("text", "text1|[text2]|…", "ต่อข้อความ (รับช่วงได้)", "Joins text (ranges allowed)", "连接文本"),
  CONCATENATE: d("text", "text1|[text2]|…", "ต่อข้อความ", "Joins text", "连接文本"),
  TEXTJOIN: d("text", "delimiter|ignore_empty|text1|…", "ต่อข้อความพร้อมตัวคั่น", "Joins text with a delimiter", "用分隔符连接", '=TEXTJOIN(", ",TRUE,A2:A9)'),
  SUBSTITUTE: d("text", "text|old_text|new_text", "แทนที่ข้อความ", "Replaces text", "替换文本"),
  REPLACE: d("text", "old_text|start_num|num_chars|new_text", "แทนที่ตามตำแหน่ง", "Replaces by position", "按位置替换"),
  FIND: d("text", "find_text|within_text|[start_num]", "หาตำแหน่ง (ตรงตัวพิมพ์)", "Position of text (case-sensitive)", "查找位置（区分大小写）"),
  SEARCH: d("text", "find_text|within_text|[start_num]", "หาตำแหน่ง (ไม่สนตัวพิมพ์ · ใช้ * ? ได้)", "Position of text (case-insensitive, wildcards)", "查找位置（不区分大小写）"),
  TEXT: d("text", "value|format_text", "แปลงตัวเลขเป็นข้อความตามรูปแบบ", "Formats a number as text", "按格式转文本", '=TEXT(A2,"dd/mm/yyyy")'),
  VALUE: d("text", "text", "แปลงข้อความเป็นตัวเลข", "Converts text to a number", "文本转数字"),
  EXACT: d("text", "text1|text2", "เหมือนกันทุกตัวอักษรไหม", "Are two texts identical", "是否完全相同"),
  REPT: d("text", "text|number_times", "ซ้ำข้อความ", "Repeats text", "重复文本"),
  BAHTTEXT: d("text", "number", "จำนวนเงินเป็นคำอ่านภาษาไทย", "Amount in Thai words (baht)", "泰文金额大写", "=BAHTTEXT(1250.5)"),
  CHAR: d("text", "number", "อักขระจากรหัส", "Character from a code", "字符"), CODE: d("text", "text", "รหัสอักขระตัวแรก", "Code of the first character", "字符代码"),
  // ── วันที่ / เวลา ──
  TODAY: d("date", "", "วันนี้", "Today's date", "今天"), NOW: d("date", "", "วันและเวลาปัจจุบัน", "Current date and time", "现在"),
  DATE: d("date", "year|month|day", "สร้างวันที่", "Builds a date", "构造日期"), TIME: d("date", "hour|minute|second", "สร้างเวลา", "Builds a time", "构造时间"),
  DAY: d("date", "date", "วันที่ (1–31)", "Day of month", "日"), MONTH: d("date", "date", "เดือน (1–12)", "Month", "月"), YEAR: d("date", "date", "ปี ค.ศ.", "Year", "年"),
  HOUR: d("date", "time", "ชั่วโมง", "Hour", "小时"), MINUTE: d("date", "time", "นาที", "Minute", "分钟"), SECOND: d("date", "time", "วินาที", "Second", "秒"),
  DATEDIF: d("date", "start_date|end_date|unit", "ระยะห่างวันที่ (Y ปี · M เดือน · D วัน · YM · MD · YD)", "Difference between dates (Y, M, D, YM, MD, YD)", "日期差", '=DATEDIF(B2,TODAY(),"Y")'),
  DAYS: d("date", "end_date|start_date", "จำนวนวันระหว่างวันที่", "Days between dates", "天数"),
  EDATE: d("date", "start_date|months", "เลื่อนวันที่ไปกี่เดือน", "Date some months away", "加月份"),
  EOMONTH: d("date", "start_date|months", "วันสิ้นเดือน", "End of month", "月末"),
  WEEKDAY: d("date", "date|[return_type]", "วันในสัปดาห์ (1=อาทิตย์ · ใส่ 2 ให้ 1=จันทร์)", "Day of week (1=Sun; type 2: 1=Mon)", "星期几"),
  WEEKNUM: d("date", "date|[return_type]", "สัปดาห์ที่ของปี", "Week number of the year", "周数"),
  ISOWEEKNUM: d("date", "date", "สัปดาห์ที่แบบ ISO", "ISO week number", "ISO 周数"),
  NETWORKDAYS: d("date", "start_date|end_date|[holidays]", "จำนวนวันทำงาน (จ.–ศ.) หักวันหยุด", "Working days (Mon–Fri) minus holidays", "工作日数"),
  WORKDAY: d("date", "start_date|days|[holidays]", "วันทำงานถัดไปอีก n วัน", "Date n working days away", "工作日后的日期"),
  DATEVALUE: d("date", "date_text", "ข้อความเป็นวันที่", "Text to date", "文本转日期"), TIMEVALUE: d("date", "time_text", "ข้อความเป็นเวลา", "Text to time", "文本转时间"),
  // ── ข้อมูล ──
  ISBLANK: d("info", "value", "ว่างไหม", "Is empty", "是否为空"), ISNUMBER: d("info", "value", "เป็นตัวเลขไหม", "Is a number", "是否为数字"), ISTEXT: d("info", "value", "เป็นข้อความไหม", "Is text", "是否为文本"),
  ISERROR: d("info", "value", "ผิดพลาดไหม", "Is an error", "是否为错误"), ISNA: d("info", "value", "เป็น #N/A ไหม", "Is #N/A", "是否为 #N/A"),
  ISEVEN: d("info", "number", "เป็นเลขคู่ไหม", "Is even", "是否偶数"), ISODD: d("info", "number", "เป็นเลขคี่ไหม", "Is odd", "是否奇数"), NA: d("info", "", "ค่า #N/A", "Returns #N/A", "返回 #N/A"),
};
export const FN_CATS: { id: FnCat; th: string; en: string; zh: string }[] = [
  { id: "math", th: "คณิตศาสตร์", en: "Math", zh: "数学" }, { id: "stat", th: "สถิติ / เงื่อนไข", en: "Statistical", zh: "统计" },
  { id: "logic", th: "ตรรกะ", en: "Logical", zh: "逻辑" }, { id: "lookup", th: "ค้นหา / อ้างอิง", en: "Lookup", zh: "查找" },
  { id: "text", th: "ข้อความ", en: "Text", zh: "文本" }, { id: "date", th: "วันที่ / เวลา", en: "Date & time", zh: "日期时间" }, { id: "info", th: "ข้อมูล", en: "Information", zh: "信息" },
];

/** สถานะช่วยพิมพ์สูตร ณ ตำแหน่งเคอร์เซอร์: ชื่อที่กำลังพิมพ์ (ให้เติม) + ฟังก์ชัน/อาร์กิวเมนต์ที่อยู่ข้างใน */
export function formulaContext(text: string, caret: number): { prefix: string | null; prefixStart: number; fn: string | null; argIndex: number } {
  const t = text.slice(0, caret);
  if (!t.startsWith("=")) return { prefix: null, prefixStart: 0, fn: null, argIndex: 0 };
  // ข้ามข้อความใน "..."
  let q = false; const stack: { name: string; arg: number }[] = []; let tokStart = -1;
  for (let i = 1; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"') { q = !q; continue; }
    if (q) continue;
    if (ch === "(") { const m = /([A-Za-z_][A-Za-z0-9_.]*)\s*$/.exec(t.slice(1, i)); stack.push({ name: m ? m[1].toUpperCase() : "", arg: 0 }); }
    else if (ch === ")") stack.pop();
    else if ((ch === "," || ch === ";") && stack.length) stack[stack.length - 1].arg++;
  }
  void tokStart;
  const m = q ? null : /(^|[=(,;+\-*/^&<>:\s])([A-Za-z_][A-Za-z0-9_.]*)$/.exec(t);
  const prefix = m && !/^[A-Za-z]{1,3}\d/.test(m[2]) ? m[2] : null;
  const top = stack[stack.length - 1];
  return { prefix, prefixStart: prefix ? t.length - prefix.length : caret, fn: top?.name || null, argIndex: top?.arg ?? 0 };
}
