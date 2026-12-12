import test from 'node:test'
import assert from 'node:assert/strict'
import { beijingToday, statisticsRange, statisticsDateRange, fillStatisticsTrend, normalizeStatistics } from './campusStatistics.js'

test('北京时间跨日及快捷范围不受宿主时区影响', () => {
  assert.equal(beijingToday(new Date('2026-12-09T16:05:00Z')), '2026-12-10')
  assert.deepEqual(statisticsRange('week', '2026-12-10'), ['2026-12-04', '2026-12-10'])
  assert.deepEqual(statisticsRange('month', '2026-12-10'), ['2026-11-11', '2026-12-10'])
  assert.deepEqual(statisticsRange('current', '2026-12-10'), ['2026-12-01', '2026-12-10'])
})

test('日趋势补齐缺失日期，包含首尾及闰日，保留已有数量', () => {
  assert.deepEqual(fillStatisticsTrend('2024-02-28', '2024-03-01', 'DAY', [{ period: '2024-02-29', count: 5 }]), [
    { period: '2024-02-28', count: 0 }, { period: '2024-02-29', count: 5 }, { period: '2024-03-01', count: 0 },
  ])
})

test('月范围转换为完整月份，正确处理闰年、大小月和跨年', () => {
  assert.deepEqual(statisticsDateRange(['2024-02', '2024-02'], 'MONTH'), ['2024-02-01', '2024-02-29'])
  assert.deepEqual(statisticsDateRange(['2026-02', '2026-02'], 'MONTH'), ['2026-02-01', '2026-02-28'])
  assert.deepEqual(statisticsDateRange(['2025-12', '2026-04'], 'MONTH'), ['2025-12-01', '2026-04-30'])
  assert.deepEqual(statisticsDateRange(['2026-11', '2026-12'], 'MONTH'), ['2026-11-01', '2026-12-31'])
})

test('年范围覆盖完整自然年，日和自动汇总保留精确日期', () => {
  assert.deepEqual(statisticsDateRange(['2024', '2026'], 'YEAR'), ['2024-01-01', '2026-12-31'])
  for (const granularity of ['DAY', 'AUTO']) assert.deepEqual(statisticsDateRange(['2026-02-12', '2026-03-15'], granularity), ['2026-02-12', '2026-03-15'])
})

test('拒绝不完整、倒置或无效的日期、月份及年份输入', () => {
  for (const [periods, granularity] of [[null, 'MONTH'], [['2026-01'], 'MONTH'], [['2026-13', '2026-14'], 'MONTH'], [['2026-03', '2026-02'], 'MONTH'], [['2026', '2025'], 'YEAR'], [['2026-02-30', '2026-03-01'], 'DAY']]) {
    assert.throws(() => statisticsDateRange(periods, granularity))
  }
})

test('采用返回的月粒度，正确补齐跨年的部分月份', () => {
  assert.deepEqual(fillStatisticsTrend('2025-11-15', '2026-01-02', 'MONTH', [{ period: '2025-12', count: 13 }]), [
    { period: '2025-11', count: 0 }, { period: '2025-12', count: 13 }, { period: '2026-01', count: 0 },
  ])
  assert.deepEqual(fillStatisticsTrend('2024-12-31', '2026-01-01', 'YEAR', [{ period: '2025', count: 8 }]).map(row => row.count), [0, 8, 0])
})

test('预约单数、取消单数与时段数独立读取，不根据趋势或状态重算', () => {
  const result = normalizeStatistics({ startDate: '2026-12-10', endDate: '2026-12-10', granularity: 'DAY', totalBookingCount: '4', cancelledBookingCount: '1', totalItemCount: '9', itemStatusCounts: [{ status: 2, count: '7' }, { status: '99', count: 2 }], trendCounts: [{ period: '2026-12-10', count: '4' }] }, 'bookings')
  assert.equal(result.total, 4)
  assert.equal(result.cancelledBookingCount, 1)
  assert.equal(result.totalItemCount, 9)
  assert.deepEqual(result.statusCounts, [{ status: '2', count: 7 }, { status: '99', count: 2 }])
})

test('有效的零数据可以补零，缺失响应和异常数量不能伪装成零', () => {
  const empty = { startDate: '2026-12-10', endDate: '2026-12-10', granularity: 'DAY', totalOrders: 0, statusCounts: [], trendCounts: [] }
  assert.deepEqual(normalizeStatistics(empty, 'orders').trendCounts, [{ period: '2026-12-10', count: 0 }])
  assert.throws(() => normalizeStatistics(null, 'orders'))
  for (const value of [undefined, null, '', -1, 'bad']) assert.throws(() => normalizeStatistics({ ...empty, totalOrders: value }, 'orders'))
})

test('拒绝非法日期、倒置范围和未解析的 AUTO 粒度', () => {
  assert.throws(() => fillStatisticsTrend('2026-02-30', '2026-03-01', 'DAY', []))
  assert.throws(() => fillStatisticsTrend('2026-12-10', '2026-12-01', 'DAY', []))
  assert.throws(() => fillStatisticsTrend('2026-12-01', '2026-12-10', 'AUTO', []))
})
