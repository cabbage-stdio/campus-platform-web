const HOUR = 60 * 60 * 1000;
const SLOT_HOURS = { 1: [6, 10], 2: [10, 14], 3: [14, 18], 4: [18, 22], 5: [22, 24] };

export const bookingStatuses = [
  { value: "0", label: "待签到" },
  { value: "1", label: "使用中" },
  { value: "2", label: "已结束" },
  { value: "3", label: "已超时" },
];

export function bookingTime(value) {
  if (value == null || value === "") return NaN;
  if (typeof value === "number") return value;
  const text = String(value).replace(" ", "T");
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : `${text}+08:00`);
}

export function bookingClock(value) {
  const time = bookingTime(value);
  if (!Number.isFinite(time)) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(time);
}

export function bookingDateLabel(value) {
  const time = bookingTime(`${value}T00:00:00`);
  if (!Number.isFinite(time)) return "日期待更新";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric",
  }).format(time);
}

export function flattenBookings(bookings, now) {
  return bookings.flatMap((booking) => (booking.items || []).map((item) => {
    const hours = SLOT_HOURS[item.slotNo];
    const midnight = bookingTime(`${booking.bookingDate}T00:00:00`);
    const start = bookingTime(item.startTime) || (hours ? midnight + hours[0] * HOUR : NaN);
    const end = bookingTime(item.endTime) || (hours ? midnight + hours[1] * HOUR : NaN);
    const cancelled = String(booking.status) === "1";
    const hasStatus = bookingStatuses.some((s) => s.value === String(item.status));
    // 旧接口没有时段状态，不能据此认定用户已签到或爽约。
    const status = cancelled ? "2" : hasStatus ? String(item.status) : end <= now ? "2" : "unknown";
    const finishReason = cancelled ? "CANCEL" : item.finishReason || (!hasStatus && end <= now ? "LEGACY_END" : "");
    return {
      ...item, booking, key: `${booking.id}-${item.id}`, start, end, status, finishReason,
      deadline: bookingTime(item.checkinDeadline),
      timeLabel: `${bookingClock(start)} — ${hours?.[1] === 24 ? "次日 " : ""}${bookingClock(end)}`,
      statusLabel: bookingStatuses.find((s) => s.value === status)?.label || "记录待更新",
    };
  }));
}

export function slotAction(slot, now) {
  if (slot.status === "unknown") return { disabled: true, label: "签到暂不可用", hint: "暂未取得该时段的签到记录，请稍后刷新。" };
  if (slot.status === "3") return { disabled: true, label: "已超时", hint: "未按时签到。" };
  if (slot.status === "2") {
    const reasons = { EARLY_CHECKOUT: "已提前签退", NORMAL_END: "使用时间已结束", CANCEL: "预约已取消", LEGACY_END: "历史预约已结束" };
    return { disabled: true, label: "已结束", hint: reasons[slot.finishReason] || "该时段已结束" };
  }
  if (!Number.isFinite(slot.start) || !Number.isFinite(slot.end)) return { disabled: true, label: "时间待更新", hint: "预约时间暂不可用，请刷新后重试。" };
  if (now >= slot.end) return { disabled: true, label: "等待状态更新", hint: "时段已到期，等待系统更新记录。" };
  if (slot.status === "1") {
    const cutoffTime = slot.end - 20 * 60 * 1000;
    return {
      type: "checkout", permission: "campus:booking:checkout", disabled: now < slot.start || now >= cutoffTime,
      label: "提前签退", hint: now < slot.start ? "时段尚未开始，暂不能签退。" : now < cutoffTime ? `若提前离开，可在 ${bookingClock(cutoffTime)} 前签退，最后20分钟不能签退` : "已到提前签退截止时间，当前时段不能再提前签退。",
    };
  }
  if (now < slot.start) return { disabled: true, label: "尚未开放签到", hint: `${bookingClock(slot.start)} 开放签到${Number.isFinite(slot.deadline) ? `，${bookingClock(slot.deadline)} 截止。` : "。"}` };
  if (!Number.isFinite(slot.deadline)) return { disabled: true, label: "签到信息待更新", hint: "暂未取得签到截止时间，请稍后刷新。" };
  if (now > slot.deadline) return { disabled: true, label: "签到已截止", hint: "已超过签到截止时间，等待系统释放座位。" };
  return {
    type: "checkin", permission: "campus:booking:checkIn", disabled: false, label: "立即签到",
    hint: `${bookingClock(slot.deadline)}${slot.deadline === slot.end ? " 前完成签到" : " 截止签到"}，超时自动取消当前预约。`,
  };
}

export function canCancelBooking(booking, now) {
  return booking.canCancel === true && String(booking.status) === "0" && booking.items?.length > 0 &&
    booking.items.every((item) => {
      const hours = SLOT_HOURS[item.slotNo];
      const start = bookingTime(item.startTime) || (hours ? bookingTime(`${booking.bookingDate}T00:00:00`) + hours[0] * HOUR : NaN);
      return start > now && (item.status == null || String(item.status) === "0");
    });
}
