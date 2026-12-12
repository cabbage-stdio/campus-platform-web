const DAY = 86400000

function dateMillis(value) {
  const time = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value + 'T00:00:00Z') : NaN
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error('统计日期无效')
  return time
}

export function beijingToday(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function statisticsRange(preset, today = beijingToday()) {
  const end = dateMillis(today)
  const start = preset === 'current' ? today.slice(0, 7) + '-01' : new Date(end - (preset === 'week' ? 6 : 29) * DAY).toISOString().slice(0, 10)
  return [start, today]
}

export function statisticsDateRange(periods, granularity) {
  if (!Array.isArray(periods) || periods.length !== 2) throw new Error('请选择有效的统计范围')
  const pattern = granularity === 'MONTH' ? /^\d{4}-(0[1-9]|1[0-2])$/ : granularity === 'YEAR' ? /^\d{4}$/ : /^\d{4}-\d{2}-\d{2}$/
  if (!periods.every(value => typeof value === 'string' && pattern.test(value)) || periods[0] > periods[1]) throw new Error('请选择有效的统计范围')
  const [start, end] = periods
  if (granularity === 'YEAR') return [start + '-01-01', end + '-12-31']
  if (granularity === 'MONTH') {
    const lastDay = new Date(dateMillis(end + '-01'))
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
    return [start + '-01', lastDay.toISOString().slice(0, 10)]
  }
  periods.forEach(dateMillis)
  return [...periods]
}

function count(value) {
  const number = value === null || value === undefined || value === '' ? NaN : Number(value)
  if (!Number.isSafeInteger(number) || number < 0) throw new Error('统计数量无效，请刷新重试')
  return number
}

export function fillStatisticsTrend(startDate, endDate, granularity, rows) {
  let cursor = dateMillis(startDate)
  const end = dateMillis(endDate)
  if (cursor > end || !['DAY', 'MONTH', 'YEAR'].includes(granularity) || !Array.isArray(rows)) throw new Error('统计范围或汇总方式无效')
  const counts = new Map(rows.map(row => [row.period, count(row.count)]))
  if (granularity === 'MONTH') cursor = Date.UTC(Number(startDate.slice(0, 4)), Number(startDate.slice(5, 7)) - 1, 1)
  if (granularity === 'YEAR') cursor = Date.UTC(Number(startDate.slice(0, 4)), 0, 1)
  const result = []
  while (cursor <= end) {
    const date = new Date(cursor)
    const period = date.toISOString().slice(0, granularity === 'DAY' ? 10 : granularity === 'MONTH' ? 7 : 4)
    result.push({ period, count: counts.get(period) ?? 0 })
    cursor = granularity === 'DAY' ? cursor + DAY : Date.UTC(date.getUTCFullYear() + (granularity === 'YEAR' ? 1 : 0), granularity === 'MONTH' ? date.getUTCMonth() + 1 : 0, 1)
  }
  return result
}

export function normalizeStatistics(data, kind) {
  if (!data || !Array.isArray(data[kind === 'orders' ? 'statusCounts' : 'itemStatusCounts'])) throw new Error('统计数据不完整，请刷新重试')
  const trendCounts = fillStatisticsTrend(data.startDate, data.endDate, data.granularity, data.trendCounts)
  const statusCounts = (kind === 'orders' ? data.statusCounts : data.itemStatusCounts).map(row => ({ status: String(row.status), count: count(row.count) }))
  const common = { startDate: data.startDate, endDate: data.endDate, granularity: data.granularity, trendCounts, statusCounts }
  return kind === 'orders'
    ? { ...common, total: count(data.totalOrders) }
    : { ...common, total: count(data.totalBookingCount), totalItemCount: count(data.totalItemCount), cancelledBookingCount: count(data.cancelledBookingCount) }
}
