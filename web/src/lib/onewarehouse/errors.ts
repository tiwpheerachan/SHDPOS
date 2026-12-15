// แม็พ error code (§9) → ข้อความ th/en/zh — ใช้ร่วมทั้ง local engine และ REST
type Locale = "th" | "en" | "zh";

const MSG: Record<string, { th: string; en: string; zh: string }> = {
  serial_unknown: { th: "ไม่รู้จัก Serial นี้", en: "Unknown serial", zh: "未知序列号" },
  serial_wrong_warehouse: { th: "Serial อยู่คนละคลัง", en: "Serial in wrong warehouse", zh: "序列号属其他仓" },
  serial_wrong_sku: { th: "Serial ไม่ตรงรุ่น/SKU", en: "Serial on wrong SKU", zh: "序列号与SKU不符" },
  serial_duplicate: { th: "สแกน Serial นี้ซ้ำ", en: "Duplicate serial", zh: "序列号重复" },
  serial_not_shipped: { th: "Serial นี้ไม่ได้ถูกส่งมา", en: "Serial was not shipped", zh: "该序列号未发出" },
  sku_not_on_order: { th: "SKU นี้ไม่อยู่ในใบโอน", en: "SKU not on this transfer", zh: "SKU不在单据内" },
  serial_moved_in_jst: { th: "Serial นี้ถูกขายหรือย้ายใน JST ไปแล้ว — ใช้ตัวอื่น หรือแจ้งทีมคลังตรวจ", en: "Serial was sold or moved in JST", zh: "该序列号已在JST售出或移动" },
  jst_not_implemented: { th: "ส่งเข้า JST แล้วยกเลิกในระบบไม่ได้ — แจ้งทีมคลังกลางให้ยกเลิกใน JST", en: "Already sent to JST — ask the warehouse team to cancel in JST", zh: "已提交JST，请联系仓库在JST取消" },
  dispatch_partial: { th: "ส่งเข้า JST ได้บางส่วน — กดยืนยันส่งอีกครั้ง ระบบจะส่งเฉพาะสินค้าที่ค้าง", en: "Partially sent to JST — dispatch again to send the rest", zh: "部分已提交JST，请再次发货" },
  putaway_pending: { th: "ของรับแล้วแต่ยังไม่ขึ้นชั้นในคลังกลาง — กดดำเนินการต่อเพื่อลองใหม่", en: "Received but not put away yet — retry", zh: "已收货但未上架，请重试" },
  qty_mismatch: { th: "จำนวนไม่ตรงกับที่ส่ง", en: "Quantity mismatch", zh: "数量不符" },
  transfer_version_conflict: { th: "มีคนอัปเดตเอกสารนี้แล้ว — โหลดใหม่", en: "Updated by someone else — reload", zh: "已被他人更新，请重载" },
  transfer_concurrency: { th: "ชนกันชั่วคราว — กำลังลองใหม่", en: "Concurrency — retrying", zh: "并发冲突，重试中" },
  transfer_wrong_status: { th: "สถานะเอกสารไม่ถูกต้องสำหรับขั้นนี้", en: "Wrong status for this step", zh: "单据状态不符" },
  step_not_allowed: { th: "ทำขั้นนี้ไม่ได้ในสถานะปัจจุบัน", en: "Step not allowed now", zh: "当前步骤不允许" },
  transfer_multi_line_unsupported: { th: "ยังไม่รองรับหลายบรรทัดในเอกสารนี้", en: "Multi-line not supported", zh: "暂不支持多行" },
  jst_sync_failed: { th: "ซิงค์กับ JST ไม่สำเร็จ", en: "JST sync failed", zh: "JST同步失败" },
  serial_count_mismatch: { th: "จำนวน Serial ไม่เท่ากับจำนวนที่สั่ง", en: "Serial count ≠ qty", zh: "序列号数量≠数量" },
  not_serialized: { th: "สินค้านี้ยังไม่จัดประเภท Serial — ส่งไม่ได้", en: "Item unclassified — cannot ship", zh: "未分类序列 — 不可发货" },
  insufficient_available: { th: "ของพร้อมโอน (Available) ไม่พอ", en: "Not enough available to reserve", zh: "可用量不足" },
  insufficient_on_hand: { th: "ของในสต๊อก (On Hand) ไม่พอส่ง", en: "Not enough on-hand to ship", zh: "现货不足" },
  receive_exceeds_outstanding: { th: "รับเกินยอดค้างรับ", en: "Received more than outstanding", zh: "收货超过待收" },
  transfer_not_found: { th: "ไม่พบใบโอนนี้", en: "Transfer not found", zh: "未找到单据" },
  return_not_found: { th: "ไม่พบใบส่งคืนนี้", en: "Return not found", zh: "未找到退回单" },
  return_wrong_status: { th: "สถานะใบส่งคืนไม่ถูกต้องสำหรับขั้นนี้", en: "Wrong return status for this step", zh: "退回单状态不符" },
  return_serials_required: { th: "ต้องสแกน SN ของที่จะส่งคืนให้ครบก่อน", en: "Scan all return serials first", zh: "请先扫描退回序列号" },
  return_serial_mismatch: { th: "SN ที่รับคืนไม่ตรงกับ SN ที่ส่งคืน", en: "Received SN not in the returned set", zh: "收回序列号与退回不符" },
};

/** แปลง error code → ข้อความตามภาษา (params ใส่ต่อท้ายถ้ามี) */
export function owErrorMessage(code: string, l: Locale, params?: Record<string, unknown>): string {
  const m = MSG[code];
  const base = m ? (l === "th" ? m.th : l === "zh" ? m.zh : m.en) : code;
  const sn = params?.serialNo ?? params?.sku;
  return sn ? `${base} (${sn})` : base;
}
