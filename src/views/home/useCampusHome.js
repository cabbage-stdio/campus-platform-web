import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import useUserStore from '@/store/modules/user'
import { checkPermi } from '@/utils/permission'
import { listMyBookings } from '@/api/campus/seatBooking'
import { listMyOrders } from '@/api/campus/myOrder'
import { listOrder } from '@/api/campus/order'
import { listTechnicianOrders } from '@/api/campus/technicianOrder'
import { listNoticeTop } from '@/api/system/notice'
import { bookingClock, bookingDateLabel, bookingTime, flattenBookings, slotAction } from '@/utils/seatBooking'
import { isRework, reworkLabel } from '@/utils/repairOrder'
import { orderLocation, orderTime, stateOf } from '@/views/campus/myOrder/order'

const dayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' })
const homeDay = (time) => dayFormatter.format(time)
const routeTitles = {
  seats: ['学生预约', '座位预约'], bookings: ['我的预约'], myOrders: ['我的报修'],
  technician: ['维修工作台', '维修工单'], orders: ['报修工单', '工单管理'],
  bookingAdmin: ['预约管理', '预约记录', '管理预约'], seatAdmin: ['座位管理', '座位信息'], devices: ['设备管理', '设备信息'],
}
const routeNames = { seats: 'SeatBooking', bookings: 'MyBooking', myOrders: 'MyOrder', technician: 'TechnicianOrder', orders: 'Order', bookingAdmin: 'Booking', seatAdmin: 'Seat', devices: 'Device' }

export default function useCampusHome() {
  const router = useRouter()
  const user = useUserStore()
  const now = ref(Date.now())
  const loading = ref(false)
  const bookings = ref(null)
  const orders = ref(null)
  const statusData = ref({})
  const notices = ref([])
  const noticesFailed = ref(false)
  const trend = ref([])
  const trendFailed = ref(false)
  const errors = ref([])
  let generation = 0, timer

  // Resolve the actual authorized routes; menu parents are configurable in the database.
  const routes = computed(() => Object.fromEntries(Object.entries(routeTitles).map(([key, titles]) => {
    const route = router.getRoutes().find(item => !item.children.length &&
      (titles.includes(item.meta?.title) || String(item.name).toLowerCase() === routeNames[key].toLowerCase()))
    return [key, route?.path]
  })))
  const can = (permission) => checkPermi([permission])
  const profile = computed(() => {
    if (can('campus:order:list')) return 'admin'
    if (can('campus:order:technician:list')) return 'technician'
    if (can('campus:booking:my') && !user.roles.includes('teacher')) return 'student'
    return 'teacher'
  })
  const hasBookings = computed(() => profile.value === 'student' && can('campus:booking:my'))
  const hasOrders = computed(() => profile.value === 'admin' || profile.value === 'technician' || can('campus:order:my:query'))
  const roleLabel = computed(() => ({ admin: '管理员', technician: '维修人员', student: '学生', teacher: user.roles.includes('teacher') ? '老师' : '校园用户' })[profile.value])
  const orderRoute = computed(() => profile.value === 'admin' ? 'orders' : profile.value === 'technician' ? 'technician' : 'myOrders')
  const statusNumbers = computed(() => profile.value === 'admin' ? ['0', '1', '2', '3'] : profile.value === 'technician' ? ['1', '2', '3', '4'] : profile.value === 'teacher' ? ['3', '2', '1', '0', '4'] : ['3', '2', '4'])
  const orderApi = (params) => (profile.value === 'admin' ? listOrder : profile.value === 'technician' ? listTechnicianOrders : listMyOrders)(params)
  const count = (status) => statusData.value[status]?.total ?? null

  function go(key, query = {}) {
    if (routes.value[key]) router.push({ path: routes.value[key], query })
  }
  function openOrder(order) {
    go(orderRoute.value, order ? { orderNo: order.orderNo, homeOrder: String(order.id) } : {})
  }
  function table(response) {
    if (!Array.isArray(response.rows) || response.total == null || !Number.isInteger(Number(response.total)) || Number(response.total) < 0) throw new Error('列表暂不可用')
    return { rows: response.rows, total: Number(response.total) }
  }

  async function refresh() {
    if (loading.value) return
    const request = ++generation
    loading.value = true
    now.value = Date.now()
    const jobs = [{ key: 'notices', run: () => listNoticeTop() }]
    if (hasBookings.value) jobs.push({ key: 'bookings', run: () => listMyBookings({ pageNum: 1, pageSize: 20 }).then(table) })
    if (hasOrders.value) {
      jobs.push({ key: 'orders', run: () => orderApi({ pageNum: 1, pageSize: 6 }).then(table) })
      statusNumbers.value.forEach(status => jobs.push({ key: `status-${status}`, run: () => orderApi({ status, pageNum: 1, pageSize: 1 }).then(table) }))
    }
    if (profile.value === 'admin') {
      for (let i = 6; i >= 0; i--) {
        const date = homeDay(now.value - i * 86400000)
        jobs.push({ key: `day-${date}`, run: () => listOrder({ pageNum: 1, pageSize: 1, params: { beginCreateTime: `${date} 00:00:00`, endCreateTime: `${date} 23:59:59` } }).then(table) })
      }
    }
    const results = await Promise.allSettled(jobs.map(job => job.run()))
    if (request !== generation) return
    errors.value = []
    trend.value = []
    trendFailed.value = false
    results.forEach((result, index) => {
      const key = jobs[index].key
      const ok = result.status === 'fulfilled'
      const value = ok ? result.value : null
      if (!ok) errors.value.push(key)
      if (key === 'notices') {
        noticesFailed.value = !ok || !Array.isArray(value?.data)
        notices.value = noticesFailed.value ? [] : value.data
        if (noticesFailed.value && ok) errors.value.push(key)
      } else if (key === 'bookings') bookings.value = value
      else if (key === 'orders') orders.value = value
      else if (key.startsWith('status-')) statusData.value[key.slice(7)] = value
      else if (key.startsWith('day-')) {
        trend.value.push({ date: key.slice(4), total: value?.total ?? null })
        if (!ok) trendFailed.value = true
      }
    })
    loading.value = false
  }

  const bookingSlots = computed(() => flattenBookings(bookings.value?.rows || [], now.value))
  const featuredSlot = computed(() => bookingSlots.value
    .filter(slot => ['0', '1', 'unknown'].includes(slot.status) && slot.end > now.value)
    .sort((a, b) => (a.status === '1' ? 0 : a.start <= now.value ? 1 : 2) - (b.status === '1' ? 0 : b.start <= now.value ? 1 : 2) || a.start - b.start)[0])
  const attention = computed(() => ({
    booking: !loading.value && hasBookings.value && can('campus:booking:checkIn') && bookingSlots.value.some(slot => {
      const action = slotAction(slot, now.value)
      return action.type === 'checkin' && !action.disabled
    }),
    confirm: !loading.value && !['admin', 'technician'].includes(profile.value) && hasOrders.value && can('campus:order:my:confirm') && count('3') > 0,
    accept: !loading.value && profile.value === 'technician' && can('campus:order:technician:accept') && count('1') > 0,
    repair: !loading.value && profile.value === 'technician' && can('campus:order:technician:repair') && count('2') > 0,
    dispatch: !loading.value && profile.value === 'admin' && can('campus:order:edit') && count('0') > 0,
  }))
  const feature = computed(() => {
    const base = { note: '今天的校园服务', title: '把时间留给更重要的事。', object: '暂时没有待处理的事项', location: '', time: '', tag: '暂无待办', tone: 'gray', hint: '新的处理进度会在这里提醒你。', action: '查看记录', run: () => openOrder(), disabled: !routes.value[orderRoute.value] }
    if (hasBookings.value) {
      if (!bookings.value) return { ...base, title: '预约信息暂不可用。', object: '预约记录未加载成功', hint: '请刷新重试，或前往我的预约查看。', tag: '待刷新', action: '重新加载', run: refresh, disabled: false }
      const slot = featuredSlot.value
      if (!slot) return { ...base, note: '你的下一段专注', title: '找个位置，开始专注。', object: '近期暂无待使用的预约', hint: '这里展示最近 20 笔预约中的待使用时段，可前往我的预约查看全部记录。', action: routes.value.seats ? '去选座' : '我的预约', run: () => go(routes.value.seats ? 'seats' : 'bookings'), disabled: !routes.value.seats && !routes.value.bookings }
      const action = slotAction(slot, now.value)
      return { ...base, note: slot.status === '1' ? '正在使用的座位' : slot.start > now.value ? '下一段专注' : '你的座位已经准备好了', title: slot.status === '1' ? '安心专注，时间刚好。' : slot.start > now.value ? '位置已为你留好。' : action.type === 'checkin' ? `${bookingClock(slot.deadline)} 前，记得签到。` : '查看当前预约进度。', object: slot.booking.seatCode || '预约座位', location: [slot.booking.areaName, slot.booking.floorNo != null ? `${slot.booking.floorNo} 层` : ''].filter(Boolean).join(' · ') || '校园自习座位', time: `${bookingDateLabel(slot.booking.bookingDate)} · ${slot.timeLabel}`, tag: slot.statusLabel, tone: slot.status === '1' ? 'green' : 'amber', hint: action.hint, action: action.type === 'checkin' && !action.disabled ? '去签到' : '查看我的预约', run: () => go('bookings'), disabled: !routes.value.bookings }
    }
    if (!hasOrders.value) return { ...base, title: '欢迎使用校园服务。', object: '服务入口按权限显示', hint: '可用服务会按你的菜单权限显示。', action: '暂无可用入口', disabled: true }
    if (!orders.value || statusNumbers.value.some(status => count(status) == null)) return { ...base, title: '待办信息暂不可用。', object: '待办记录未加载成功', tag: '待刷新', hint: '暂未取得完整待办信息，请刷新重试。', action: '重新加载', run: refresh, disabled: false }
    const priority = profile.value === 'admin' ? ['0', '1', '2', '3'] : profile.value === 'technician' ? ['2', '1', '3'] : ['3', '2', '1', '0']
    const rows = [...(orders.value?.rows || []), ...priority.flatMap(status => statusData.value[status]?.rows || [])]
    const order = (profile.value === 'technician' ? rows.find(isRework) : null) || priority.map(status => rows.find(row => String(row.status) === status)).find(Boolean)
    if (!order) return base
    const state = stateOf(order)
    return { ...base, note: profile.value === 'admin' ? '当前优先事项 · 工单跟进' : profile.value === 'technician' ? '受派维修任务' : '我的报修进度', title: profile.value === 'admin' && String(order.status) === '0' ? `还有 ${count('0')} 项报修等待派单。` : isRework(order) ? '先看看这条返修反馈。' : String(order.status) === '3' ? '有一项维修结果等待确认。' : profile.value === 'technician' ? '今天的任务，及时处理。' : '你的报修有了新进度。', object: order.reportedItemName || order.orderNo, location: orderLocation(order), time: `${orderTime(order.createTime)} 提交`, tag: isRework(order) ? reworkLabel(order) : state.label, status: order.status, tone: ['0', '3'].includes(String(order.status)) || isRework(order) ? 'amber' : 'green', hint: isRework(order) ? '用户反馈问题仍未解决，请查看返修说明并继续跟进。' : state.hint, action: profile.value === 'admin' && String(order.status) === '0' ? '去派单' : String(order.status) === '3' ? '查看维修结果' : '查看工单', run: () => openOrder(order) }
  })
  const reminder = computed(() => {
    if (!hasOrders.value) return null
    if (profile.value === 'technician') return count('1') > 0 ? { text: `${count('1')} 项受派任务等待接单`, action: '查看待接单', run: () => go('technician', { homeStatus: '1' }) } : null
    if (profile.value === 'admin') return count('0') > 0 ? { text: `${count('0')} 项报修等待安排维修人员`, action: '查看待派单', run: () => go('orders', { homeStatus: '0' }) } : null
    return count('3') > 0 ? { text: `${count('3')} 条报修等待你确认维修结果`, action: '查看维修结果', run: () => go('myOrders', { homeStatus: '3' }) } : null
  })
  const statistics = computed(() => {
    if (profile.value === 'admin' || profile.value === 'technician') return statusNumbers.value.map(status => ({ label: stateOf({ status }).label, value: count(status), attention: profile.value === 'admin' ? status === '0' && attention.value.dispatch : status === '1' ? attention.value.accept : status === '2' && attention.value.repair, hint: profile.value === 'technician' ? '本人受派任务' : '工单总数', run: () => go(orderRoute.value, { homeStatus: status }), disabled: !routes.value[orderRoute.value] }))
    return [
      hasBookings.value ? { label: '我的预约', value: bookings.value?.total ?? null, attention: attention.value.booking, hint: '累计预约单数', run: () => go('bookings'), disabled: !routes.value.bookings } : { label: '我的报修', value: orders.value?.total ?? null, hint: '累计报修单数', run: () => openOrder(), disabled: !routes.value.myOrders },
      ...['3', '2', '4'].map(status => ({ label: `${stateOf({ status }).label}报修`, value: count(status), attention: status === '3' && attention.value.confirm, hint: '本人报修总数', run: () => go('myOrders', { homeStatus: status }), disabled: !routes.value.myOrders || !hasOrders.value })),
    ]
  })
  const records = computed(() => [
    ...(bookings.value?.rows || []).map(booking => ({ key: `booking-${booking.id}`, title: booking.seatCode || '座位预约', description: `${booking.bookingDate} · ${String(booking.status) === '1' ? '预约已取消' : `${booking.items?.length || 0} 个时段`}`, time: bookingTime(booking.createTime) || 0, tag: String(booking.status) === '1' ? '已取消' : '预约记录', tone: 'gray', kind: 'booking', run: () => go('bookings'), disabled: !routes.value.bookings })),
    ...(orders.value?.rows || []).map(order => ({ key: `order-${order.id}`, title: order.reportedItemName || order.orderNo, description: `${orderTime(order.createTime)} · ${orderLocation(order)}`, time: bookingTime(order.createTime) || 0, tag: isRework(order) ? reworkLabel(order) : stateOf(order).label, status: order.status, tone: ['0', '3'].includes(String(order.status)) ? 'amber' : 'green', kind: 'order', run: () => openOrder(order), disabled: !routes.value[orderRoute.value] })),
  ].sort((a, b) => b.time - a.time).slice(0, 3))

  function start() {
    if (timer) return
    refresh()
    timer = setInterval(() => { now.value = Date.now() }, 1000)
  }
  function stop() { clearInterval(timer); timer = null; generation++; loading.value = false }
  onMounted(start)
  onActivated(start)
  onDeactivated(stop)
  onUnmounted(stop)
  return { user, now, profile, roleLabel, routes, can, go, refresh, loading, errors, feature, reminder, attention, statistics, records, notices, noticesFailed, trend, trendFailed, hasOrders, hasBookings }
}
