import test from "node:test";
import assert from "node:assert/strict";
import { bookingTime, bookingClock, flattenBookings, slotAction, canCancelBooking } from "./seatBooking.js";

const time = (clock) => bookingTime(`2026-12-03 ${clock}:00`);
const booking = (items, extra = {}) => ({ id: 10, status: "0", bookingDate: "2026-12-03", canCancel: true, items, ...extra });
const pending = { id: 21, slotNo: 2, status: "0", startTime: "2026-12-03 10:00:00", endTime: "2026-12-03 14:00:00", checkinDeadline: "2026-12-03 10:20:00" };
const slot = (item, clock) => flattenBookings([booking([item])], time(clock))[0];

test("签到仅在开始至截止时刻内开放，结束时刻不可签到", () => {
  assert.equal(slotAction(slot(pending, "09:59"), time("09:59")).disabled, true);
  assert.equal(slotAction(slot(pending, "10:00"), time("10:00")).type, "checkin");
  assert.equal(slotAction(slot(pending, "10:20"), time("10:20")).disabled, false);
  assert.equal(slotAction(slot(pending, "10:21"), time("10:21")).disabled, true);
  const late = { ...pending, checkinDeadline: "2026-12-03 14:00:00" };
  assert.equal(slotAction(slot(late, "13:59"), time("13:59")).disabled, false);
  assert.equal(slotAction(slot(late, "14:00"), time("14:00")).disabled, true);
});

test("签退只能在最后20分钟之前，截止时刻起禁止签退", () => {
  const using = { ...pending, status: "1" };
  for (const [clock, disabled] of [["09:59", true], ["10:08", false], ["12:00", false], ["13:30", false], ["13:39", false], ["13:40", true], ["13:59", true], ["14:00", true]]) {
    assert.equal(slotAction(slot(using, clock), time(clock)).disabled, disabled, clock);
  }
  const cutoff = time("13:40");
  assert.equal(slotAction(slot(using, "13:39"), cutoff - 1).disabled, false);
  assert.equal(slotAction(slot(using, "13:40"), cutoff).disabled, true);
});

test("旧接口不包含签到状态时不推断签到或超时", () => {
  const legacy = { id: 21, slotNo: 2 };
  assert.equal(slot(legacy, "10:21").status, "unknown");
  assert.equal(slotAction(slot(legacy, "10:21"), time("10:21")).disabled, true);
  assert.equal(slot(legacy, "14:00").status, "2");
  assert.equal(slot(legacy, "14:00").finishReason, "LEGACY_END");
});

test("待签到记录缺失截止时间时不发起签到", () => {
  assert.equal(slotAction(slot({ ...pending, checkinDeadline: null }, "10:08"), time("10:08")).disabled, true);
});

test("同单时段独立显示，主表取消统一结束", () => {
  const rows = [booking([{ ...pending, status: "3" }, { id: 22, slotNo: 3, status: "0" }])];
  assert.deepEqual(flattenBookings(rows, time("10:21")).map((i) => i.status), ["3", "0"]);
  rows[0].status = "1";
  assert.deepEqual(flattenBookings(rows, time("10:21")).map((i) => [i.status, i.finishReason]), [["2", "CANCEL"], ["2", "CANCEL"]]);
});

test("整单取消要求所有时段尚未开始，不能绕过签退限制", () => {
  const row = booking([pending, { id: 22, slotNo: 3 }]);
  assert.equal(canCancelBooking(row, time("09:59")), true);
  assert.equal(canCancelBooking(row, time("10:00")), false);
  assert.equal(canCancelBooking({ ...row, canCancel: false }, time("09:59")), false);
});

test("次日00:00及无时区的服务端时间均按北京时间处理", () => {
  const night = flattenBookings([booking([{ id: 23, slotNo: 5 }])], time("21:00"))[0];
  assert.equal(night.end, bookingTime("2026-12-04T00:00:00+08:00"));
  assert.equal(night.timeLabel, "22:00 — 次日 00:00");
  assert.equal(bookingTime("2026-12-03 10:20:00"), bookingTime("2026-12-03T02:20:00Z"));
  assert.equal(bookingClock(pending.checkinDeadline), "10:20");
});
