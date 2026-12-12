<template>
  <div ref="pageElement" class="campus-statistics-page">

    <RepairPageHeader :title="currentPage.title" :icon="currentPage.icon"><el-button :icon="Refresh" :loading="loading"
        :disabled="!canQuery" @click="refresh">刷新</el-button></RepairPageHeader>

    <el-form class="filter-bar" :disabled="!canQuery || loading" @submit.prevent="applyQuery">
      <div class="date-field"><label for="statistics-range">统计{{ datePicker.unit }}</label><el-date-picker :key="datePicker.type" id="statistics-range" v-model="pickerRange"
          :type="datePicker.type" :value-format="datePicker.format" :format="datePicker.format" range-separator="至" :start-placeholder="'开始' + datePicker.unit"
          :end-placeholder="'结束' + datePicker.unit" :clearable="false" :editable="false" :unlink-panels="true" :disabled="!canQuery || loading" />
      </div>
      <div v-if="datePicker.type === 'daterange'" class="date-presets" aria-label="常用日期范围"><button v-for="item in presets" :key="item.key" type="button"
          :disabled="!canQuery || loading" :class="{ active: selectedPreset === item.key }"
          @click="choosePreset(item.key)">{{ item.label }}</button></div>
      <div class="granularity-field"><label for="statistics-granularity">汇总方式</label><el-select id="statistics-granularity"
          v-model="granularity" :disabled="!canQuery || loading" aria-label="汇总方式"><el-option label="自动" value="AUTO" /><el-option
            label="按日" value="DAY" /><el-option label="按月" value="MONTH" /><el-option label="按年" value="YEAR" /></el-select></div>
      <div class="filter-actions"><el-button type="primary" :icon="Search" native-type="submit" :loading="loading"
          :disabled="!canQuery">查询</el-button><el-button :icon="Refresh" :disabled="!canQuery || loading"
          @click="resetQuery">重置</el-button></div>
    </el-form>

    <el-result v-if="!permitted || forbidden" icon="warning" title="暂无统计查看权限" sub-title="请联系管理员开通统计查询权限。" />
    <el-result v-else-if="loadFailed" icon="warning" title="统计数据加载失败" sub-title="暂时无法获取统计数据，请稍后重试。">
      <template #extra><el-button type="primary" :loading="loading" @click="refresh">重新加载</el-button></template>
    </el-result>
    <div v-if="permitted" v-show="!loadFailed && !forbidden" v-loading="loading" class="statistics-body" :aria-busy="loading">
      <section class="metrics-strip" aria-label="核心统计指标">
        <article v-for="(metric, index) in metrics" :key="metric.label" class="metric" :class="{ 'metric-primary': index === 0 }">
          <div class="metric-label">{{ metric.label }}<el-icon>
              <component :is="metric.icon" />
            </el-icon></div>
          <div class="metric-value">{{ metric.value }}<span>{{ metric.unit }}</span></div>
          <p>{{ metric.note }}</p>
        </article>
      </section>

      <div class="charts-grid">
        <section class="panel trend-panel" aria-labelledby="trend-title">
          <div class="panel-heading">
            <div>
              <h2 id="trend-title">{{ page === 'orders' ? '工单创建趋势' : '预约单创建趋势' }}</h2>
              <p>{{ rangeLabel }}<span class="text-dot">·</span>{{ trendRows.length }}{{ periodCountUnit }}</p>
            </div><el-tooltip :disabled="!granularityAdjusted" :content="`所选范围较长，已自动切换为${granularityLabel}汇总`"><span
                class="subtle-tag">{{ granularityLabel }}</span></el-tooltip>
          </div>
          <div class="chart-summary"><span class="legend-swatch" /><span>{{ page === 'orders' ? '新增工单' : '新增预约单' }}</span><span
              class="chart-total">合计 <b>{{ format(total) }}</b> 单</span></div>
          <div ref="chartElement" v-show="hasTrendData" class="trend-chart" role="img"
            :aria-label="`${currentPage.title}，${rangeLabel}创建数量趋势；可点击下方统计明细展开查看具体数量`" />
          <div v-if="!hasTrendData && !loading" class="chart-empty"><el-icon>
              <TrendCharts />
            </el-icon><span>所选期间暂无{{ page === 'orders' ? '新增工单' : '新增预约' }}</span></div>
        </section>
        <section class="panel status-panel" aria-labelledby="status-title">
          <div class="panel-heading">
            <div>
              <h2 id="status-title">{{ page === 'orders' ? '工单状态分布' : '预约时段状态' }}</h2>
              <p>{{ page === 'orders' ? '所选期间创建工单的当前状态' : '所选预约包含时段的当前状态' }}</p>
            </div><span class="unit-label">单位：{{ page === 'orders' ? '单' : '时段' }}</span>
          </div>
          <div class="status-list" :class="{ 'four-states': page === 'bookings' }">
            <div v-for="item in statusRows" :key="item.status" class="status-row">
              <div class="status-caption"><span><i
                    :style="{ background: item.color }" />{{ item.label }}</span><b>{{ format(item.count) }}<em>{{ page === 'orders' ? '单' : '个' }}</em><small>{{ percent(item.count, statusTotal) }}</small></b>
              </div>
              <div class="status-track"><i :style="{ width: barWidth(item.count, statusTotal), background: item.color }" /></div>
            </div>
          </div>
          <div v-if="page === 'bookings'" class="status-summary">
            <span>预约时段合计</span><b>{{ format(statistics?.totalItemCount) }}<small>个</small></b></div>
          <div class="status-footer"><el-icon>
              <InfoFilled />
            </el-icon><span>{{ page === 'orders' ? '状态随工单处理进度更新' : '取消按预约单统计，与时段状态分别展示' }}</span></div>
        </section>
      </div>

      <section class="panel details-panel" aria-labelledby="details-title">
        <h2 id="details-title" class="details-heading">
          <button type="button" class="panel-heading details-toggle" :class="{ 'is-expanded': detailsVisible }"
              :disabled="!statistics || loading" :aria-expanded="detailsVisible" aria-controls="statistics-details"
              @click="detailsVisible = !detailsVisible">
            <span class="detail-title"><span class="details-label">统计明细</span><span>{{ granularityLabel }}汇总</span></span>
            <span class="detail-summary"><span class="detail-total">共 {{ trendRows.length }} 项</span><el-icon class="details-arrow"><ArrowDown /></el-icon></span>
          </button>
        </h2>
        <el-collapse-transition>
        <div v-show="detailsVisible" id="statistics-details" class="details-body">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ periodColumnLabel }}</th>
              <th scope="col">{{ page === 'orders' ? '新增工单数' : '新增预约单数' }}</th>
              <th scope="col">本期占比</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in tableRows" :key="row.period">
              <td>{{ row.period }}</td>
              <td class="numeric count-cell"><span>{{ format(row.count) }}</span><span class="table-bar"><i
                    :style="{ width: barWidth(row.count, peakCount) }" /></span></td>
              <td class="numeric">{{ percent(row.count, total) }}</td>
            </tr>
          </tbody>
        </table>
        <div class="table-footer"><span>按创建时间统计<span class="text-dot">·</span>共 {{ format(total) }}
            {{ page === 'orders' ? '张工单' : '笔预约' }}</span><el-pagination v-model:current-page="tablePage" :page-size="5"
            :total="trendRows.length" :pager-count="5" layout="prev, pager, next" background small /></div>
        </div>
        </el-collapse-transition>
      </section>
      <footer class="page-footnote"><el-icon>
          <InfoFilled />
        </el-icon>统计范围以单据创建时间为准，状态展示截至当前的处理结果。</footer>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Calendar, DataAnalysis, Document, Tickets, Refresh, Search, InfoFilled, PieChart, Tools, Clock, CircleCheck, Close, TrendCharts, ArrowDown } from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import RepairPageHeader from '@/components/RepairPageHeader/index.vue'
import { getOrderStatistics, getBookingStatistics } from '@/api/campus/statistics'
import { getDicts } from '@/api/system/dict/data'
import useDictStore from '@/store/modules/dict'
import { checkPermi } from '@/utils/permission'
import { statisticsRange, statisticsDateRange, normalizeStatistics } from '@/utils/campusStatistics'
import { orderStates } from '@/views/campus/myOrder/order'
import { bookingStatuses } from '@/utils/seatBooking'

const props = defineProps({ kind: { type: String, required: true } })
const page = props.kind
const currentPage = page === 'orders' ? { title: '工单统计', icon: DataAnalysis } : { title: '预约统计', icon: TrendCharts }
const permitted = computed(() => checkPermi(['campus:statistics:query']))
const forbidden = ref(false), loading = ref(false), loadFailed = ref(false)
const canQuery = computed(() => permitted.value && !forbidden.value)
const presets = [{ key: 'week', label: '最近7天' }, { key: 'month', label: '最近30天' }, { key: 'current', label: '本月' }]
const dateRange = ref(statisticsRange('month')), granularity = ref('AUTO')
const datePicker = computed(() => granularity.value === 'MONTH'
  ? { type: 'monthrange', format: 'YYYY-MM', unit: '月份', length: 7 }
  : granularity.value === 'YEAR' ? { type: 'yearrange', format: 'YYYY', unit: '年份', length: 4 }
    : { type: 'daterange', format: 'YYYY-MM-DD', unit: '日期', length: 10 })
const pickerRange = computed({
  get: () => dateRange.value.map(date => date.slice(0, datePicker.value.length)),
  set: periods => { if (periods) dateRange.value = statisticsDateRange(periods, granularity.value) },
})
const lastQuery = ref({ startDate: dateRange.value[0], endDate: dateRange.value[1], granularity: 'AUTO' })
const selectedPreset = computed(() => presets.find(item => statisticsRange(item.key).every((date, index) => date === dateRange.value?.[index]))?.key || '')
const statistics = ref(null), tablePage = ref(1), detailsVisible = ref(false), pageElement = ref(null), chartElement = ref(null)
const dark = ref(document.documentElement.classList.contains('dark'))
const dictionary = ref([])
let requestId = 0, chart, resizeObserver, themeObserver

const format = value => value === null || value === undefined ? '—' : new Intl.NumberFormat('zh-CN').format(value)
const percent = (value, denominator) => denominator ? (value * 100 / denominator).toFixed(1) + '%' : '—'
const barWidth = (value, denominator) => (denominator ? Math.min(100, value * 100 / denominator) : 0) + '%'
const trendRows = computed(() => statistics.value?.trendCounts || [])
const total = computed(() => statistics.value?.total)
const hasTrendData = computed(() => trendRows.value.some(row => row.count > 0))
const granularityLabel = computed(() => ({ DAY: '按日', MONTH: '按月', YEAR: '按年' })[statistics.value?.granularity] || '—')
const periodCountUnit = computed(() => ({ DAY: '天', MONTH: '个月', YEAR: '年' })[statistics.value?.granularity] || '')
const periodColumnLabel = computed(() => ({ DAY: '统计日期', MONTH: '统计月份', YEAR: '统计年份' })[statistics.value?.granularity] || '统计日期')
const granularityAdjusted = computed(() => statistics.value && lastQuery.value.granularity !== 'AUTO' && lastQuery.value.granularity !== statistics.value.granularity)
const rangeLabel = computed(() => statistics.value ? `${statistics.value.startDate.replaceAll('-', '.')} — ${statistics.value.endDate.replaceAll('-', '.')}` : '—')
const tableRows = computed(() => trendRows.value.slice((tablePage.value - 1) * 5, tablePage.value * 5))
const peakCount = computed(() => Math.max(1, ...trendRows.value.map(row => row.count)))
const stateCounts = computed(() => new Map((statistics.value?.statusCounts || []).map(row => [row.status, row.count])))
const statusRows = computed(() => {
  const labels = page === 'orders' ? orderStates : bookingStatuses
  const colors = page === 'orders' ? ['#b38a4b', '#8ca1b7', '#385573', '#c0a06b', '#6e9687', '#a5adb7', '#b57979'] : ['#b38a4b', '#6e9687', '#7f98b2', '#b57979']
  const rows = labels.map((item, index) => ({ status: item.value, label: dictionary.value.find(entry => entry.value === item.value)?.label || item.label, count: stateCounts.value.get(item.value) || 0, color: colors[index] }))
  for (const [status, count] of stateCounts.value) {
    if (!rows.some(row => row.status === status)) rows.push({ status, count, label: `未知状态（${status}）`, color: '#8996a6' })
  }
  return rows
})
const statusTotal = computed(() => statusRows.value.reduce((sum, row) => sum + row.count, 0))
const metrics = computed(() => {
  const data = statistics.value
  if (page === 'bookings') return [
    { label: '预约单数', value: format(data?.total), unit: '单', note: '所选期间内创建的预约', icon: Tickets },
    { label: '预约时段数', value: format(data?.totalItemCount), unit: '个', note: '一笔预约可包含多个时段', icon: Calendar },
    { label: '已取消预约', value: format(data?.cancelledBookingCount), unit: '单', note: '所选预约中当前已取消的主单', icon: Close },
    { label: '预约取消比例', value: data?.total ? (data.cancelledBookingCount * 100 / data.total).toFixed(1) : '—', unit: data?.total ? '%' : '', note: data ? `${format(data.cancelledBookingCount)} / ${format(data.total)} 单` : '已取消预约单数 / 预约单数', icon: PieChart },
  ]
  const count = key => stateCounts.value.get(key) || 0
  return [
    { label: '工单总数', value: format(data?.total), unit: '单', note: '所选期间内创建的报修', icon: Document },
    { label: '待处理工单', value: data ? format(count('0') + count('1') + count('2')) : '—', unit: '单', note: '待派单、待接单、处理中合计', icon: Tools },
    { label: '待确认工单', value: data ? format(count('3')) : '—', unit: '单', note: '已提交维修结果，等待报修人确认', icon: Clock },
    { label: '已完成工单', value: data ? format(count('4')) : '—', unit: '单', note: '所选工单中当前已完成', icon: CircleCheck },
  ]
})

function choosePreset(key) { dateRange.value = statisticsRange(key); applyQuery() }
function resetQuery() { granularity.value = 'AUTO'; choosePreset('month') }
function applyQuery() {
  if (!dateRange.value || dateRange.value[0] > dateRange.value[1]) { ElMessage.warning('请选择有效的统计日期'); return }
  lastQuery.value = { startDate: dateRange.value[0], endDate: dateRange.value[1], granularity: granularity.value }
  refresh()
}
async function refresh() {
  if (!canQuery.value) return
  const id = ++requestId
  loading.value = true; loadFailed.value = false
  try {
    const response = await (page === 'orders' ? getOrderStatistics : getBookingStatistics)({ ...lastQuery.value })
    if (id !== requestId) return
    statistics.value = normalizeStatistics(response.data, page)
    tablePage.value = 1
  } catch (error) {
    if (id !== requestId) return
    statistics.value = null
    forbidden.value = error?.response?.status === 403
    loadFailed.value = !forbidden.value
  } finally {
    if (id === requestId) loading.value = false
  }
}

function updateChart() {
  if (!chartElement.value || !hasTrendData.value || !chartElement.value.clientWidth) { chart?.clear(); return }
  if (!chart) chart = echarts.init(chartElement.value, null, { renderer: 'svg' })
  chart.resize()
  const palette = dark.value ? { ink: '#a8adb8', grid: '#343942', accent: '#8da8c3', fill: '#283645', surface: '#1d1d1d', text: '#e7e9ed' } : { ink: '#767e8b', grid: '#edf0f3', accent: '#385573', fill: '#f1f4f7', surface: '#fff', text: '#20242b' }
  chart.setOption({
    animation: false,
    textStyle: { fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif' },
    grid: { top: 16, right: 14, bottom: 13, left: 0, containLabel: true },
    tooltip: { trigger: 'axis', renderMode: 'richText', backgroundColor: palette.surface, borderColor: palette.grid, textStyle: { color: palette.text, fontSize: 12 }, axisPointer: { type: page === 'orders' ? 'line' : 'shadow', lineStyle: { color: '#8996a6', type: 'dashed' } }, valueFormatter: value => format(value) + ' 单' },
    xAxis: { type: 'category', data: trendRows.value.map(row => row.period), boundaryGap: page === 'bookings', axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: palette.ink, fontSize: 12, margin: 14, interval: Math.max(0, Math.ceil(trendRows.value.length / 7) - 1), formatter: value => value.length === 10 ? value.slice(5).replace('-', '/') : value } },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: palette.ink, fontSize: 12, margin: 12 }, splitLine: { lineStyle: { color: palette.grid, type: 'dashed' } }, axisTick: { show: false }, axisLine: { show: false } },
    series: [{ name: page === 'orders' ? '新增工单' : '新增预约单', type: page === 'orders' ? 'line' : 'bar', data: trendRows.value.map(row => row.count), showSymbol: false, symbolSize: 6, lineStyle: { color: palette.accent, width: 2.2 }, itemStyle: { color: palette.accent, borderRadius: [3, 3, 0, 0] }, areaStyle: page === 'orders' ? { color: palette.fill, opacity: .65 } : undefined, barMaxWidth: 17, emphasis: { itemStyle: { color: palette.accent } } }],
  }, true)
}

watch(granularity, () => { dateRange.value = statisticsDateRange(pickerRange.value, granularity.value) })
watch([statistics, dark, loading], () => nextTick(updateChart))
onMounted(() => {
  resizeObserver = new ResizeObserver(() => chart?.resize())
  resizeObserver.observe(pageElement.value)
  themeObserver = new MutationObserver(() => { dark.value = document.documentElement.classList.contains('dark') })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  if (page === 'orders' && permitted.value) {
    const store = useDictStore(), cached = store.getDict('repair_order_status')
    if (cached) dictionary.value = cached
    else getDicts('repair_order_status').then(response => {
      dictionary.value = response.data.map(item => ({ value: String(item.dictValue), label: item.dictLabel }))
      store.setDict('repair_order_status', dictionary.value)
    }).catch(() => { /* 字典失败时沿用现有状态文案，不影响统计查询。 */ })
  }
  refresh()
})
onUnmounted(() => { requestId++; resizeObserver?.disconnect(); themeObserver?.disconnect(); chart?.dispose() })
</script>

<style scoped src="./statistics.css"></style>
