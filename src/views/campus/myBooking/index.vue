<template>
  <div class="my-booking-page">
    <div class="booking-content">
      <header class="page-heading">
        <div class="heading-title">
          <h1>我的预约</h1>
          <svg class="heading-sketch" viewBox="0 0 148 56" fill="none" aria-hidden="true" focusable="false">
            <ellipse cx="72" cy="47" rx="63" ry="5" fill="currentColor" opacity=".05" />
            <g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 44h127M22 44v5m100-5v5" opacity=".35" />
              <path d="M18 24c8-3 16-2 23 2 7-4 15-5 23-2v17c-8-3-16-2-23 2-7-4-15-5-23-2Z" />
              <path d="M41 26v17m-17-13 10 1m-10 5 10 1m14-6 10-1m-10 7 10-1" opacity=".5" />
              <path d="M81 44h22m-11 0V32l11-12m-4-4 8 8 9-9-8-8Z" />
              <path d="m103 28 5 5m4-9 6 2" opacity=".3" />
              <path d="M123 35h12l-2 9h-8Zm6 0V24m0 7c-6 0-8-4-7-7 5 0 7 3 7 7Zm0-3c0-5 3-8 7-8 0 5-2 8-7 8Z" opacity=".65" />
              <path d="M9 14v5m-2.5-2.5h5m63-9v4m-2-2h4" opacity=".3" />
            </g>
          </svg>
        </div>
        <div class="heading-actions">
          <el-button :icon="Refresh" :loading="loading" :disabled="busy" @click="loadBookings()">刷新</el-button>
          <el-button :icon="InfoFilled" @click="rulesOpen = true">预约规则</el-button>
        </div>
      </header>

      <div v-if="loadFailed" class="load-error" role="alert">
        <el-icon><Warning /></el-icon>
        <span>预约记录加载失败，请刷新重试。</span>
        <el-button link :disabled="busy" @click="loadBookings()">重新加载</el-button>
      </div>

      <section v-loading="loading" class="booking-body" aria-label="我的预约记录">
        <article v-if="featured" class="focus-card">
          <div class="focus-main">
            <div class="focus-heading">
              <span><el-icon><Clock /></el-icon>{{ featured.status === '1' ? '正在使用的座位' : featured.start > now ? '下一段专注' : '当前预约' }}</span>
              <span class="status-badge" :class="`status-${featured.status}`"><i />{{ featured.statusLabel }}</span>
            </div>
            <h2>{{ featured.status === '1' ? '安心专注，时间刚好。' : '位置已为你留好。' }}</h2>
            <p class="place-label">{{ locationLabel(featured) }}</p>
            <div class="seat-line">
              <strong>{{ featured.booking.seatCode }}</strong>
              <div><span>{{ bookingDateLabel(featured.booking.bookingDate) }}</span><b>{{ featured.timeLabel }}</b></div>
            </div>
            <div class="focus-footer">
              <p>{{ slotAction(featured, now).hint }}</p>
              <SlotAction :slot="featured" :now="now" :busy="busy" :loading="actionKey === featured.key" @operate="handleOperate" />
            </div>
          </div>
          <div class="ticket">
            <span>{{ featured.status === '1' ? '时段结束' : '签到截止' }}</span>
            <strong>{{ bookingClock(featured.status === '1' ? featured.end : featured.deadline) }}</strong>
            <i />
            <p>{{ featured.status === '1' ? '提前签退可释放座位，供他人预约' : featured.start > now ? '时段开始后开放签到' : '到场后点击签到' }}</p>
            <el-icon class="ticket-chair"><OfficeBuilding /></el-icon>
            <small>每一段专注，都从这里开始</small>
          </div>
        </article>
        <div v-else-if="!loading && !loadFailed" class="focus-empty">
          <el-icon><Calendar /></el-icon>
          <div><h2>{{ total ? '当前页暂无待使用的时段' : '你的下一段专注，从预约开始。' }}</h2><p>{{ total ? '可以查看下方记录，或翻页查找其他预约。' : '前往“学生预约”选择座位，预约后在这里签到。' }}</p></div>
        </div>

        <div class="section-heading"><h2>我的时段</h2><span>每个时段独立签到 · 筛选当前页记录</span></div>
        <div class="list-tools">
          <div class="status-filters" role="group" aria-label="筛选当前页预约时段">
            <button v-for="tab in tabs" :key="tab.value" type="button" :class="{ active: statusFilter === tab.value }" :aria-pressed="statusFilter === tab.value" @click="statusFilter = tab.value">
              {{ tab.label }}<span>{{ tab.count }}</span>
            </button>
          </div>
          <span class="page-count">本页 {{ slots.length }} 个时段</span>
        </div>

        <div v-if="visibleSlots.length" class="slot-grid">
          <article v-for="slot in visibleSlots" :key="slot.key" class="slot-card">
            <div class="card-top"><span>{{ bookingDateLabel(slot.booking.bookingDate) }}</span><span class="status-badge" :class="`status-${slot.status}`"><i />{{ slot.statusLabel }}</span></div>
            <div class="card-seat"><el-icon><OfficeBuilding /></el-icon><strong>{{ slot.booking.seatCode }}</strong><span>{{ locationLabel(slot) }}</span></div>
            <h3>{{ slot.timeLabel }}</h3>
            <p class="slot-hint">{{ slotAction(slot, now).hint }}</p>
            <div class="card-footer">
              <el-button link class="record-button" @click="openDetail(slot)">预约详情 <el-icon><ArrowRight /></el-icon></el-button>
              <div class="card-actions">
                <SlotAction v-if="['0', '1', 'unknown'].includes(slot.status)" :slot="slot" :now="now" :busy="busy" :loading="actionKey === slot.key" @operate="handleOperate" />
                <span v-else-if="slot.status !== '3'" class="finish-label">{{ slot.checkinTime ? `${bookingClock(slot.checkinTime)} 已签到` : slot.finishReason === 'CANCEL' ? '主动取消' : '记录已保留' }}</span>
                <el-tooltip :content="canCancelBooking(slot.booking, now) ? `取消本单全部 ${slot.booking.items.length} 个时段，确认后立即释放座位` : String(slot.booking.status) === '1' ? '该预约已取消' : '仅整单所有时段均未开始且预约允许取消时可操作'" placement="top">
                  <span>
                    <el-button v-hasPermi="['campus:booking:cancel']" class="cancel-booking-button" type="danger" plain :disabled="busy || loading || !canCancelBooking(slot.booking, now)" :loading="actionKey === `cancel-${slot.booking.id}`" @click="handleCancel(slot.booking)">取消整单预约</el-button>
                  </span>
                </el-tooltip>
              </div>
            </div>
          </article>
        </div>
        <el-empty v-else-if="!loading && !loadFailed" :description="statusFilter === 'all' ? '暂无预约时段' : '当前页没有此状态的时段'" :image-size="90" />

        <div v-if="total > 0" class="pagination-row">
          <span>共 {{ total }} 笔预约，按预约单分页</span>
          <el-pagination v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :total="total" :disabled="busy || loading" :page-sizes="[6, 12, 24]" layout="prev, pager, next, sizes" background @current-change="loadBookings()" @size-change="handleSizeChange" />
        </div>
      </section>
      <footer class="rules-strip"><span><el-icon><CircleCheck /></el-icon>开始后 20 分钟内签到</span><span><el-icon><Clock /></el-icon>提前离开可签退释放座位</span><span><el-icon><Calendar /></el-icon>每个时段独立生效</span></footer>
    </div>

    <el-dialog v-model="rulesOpen" title="预约使用规则" width="520px" style="max-width: calc(100vw - 32px)" class="campus-booking-dialog">
      <div class="rules-list"><p><b>每个时段独立签到</b>一次预约多个时段，也需要在各时段分别签到。</p><p><b>20 分钟内到场</b>提前预约从时段开始计算；时段开始后下单，从下单起计算 20 分钟，最迟到时段结束前。</p><p><b>提前离开，签退释放座位</b>若需提前离开，可主动签退，让其他人重新预约当前时段的座位；后续时段仍然保留。只有使用中的时段可以签退，且须在结束前 20 分钟之前操作。例如 22:00—次日 00:00 的时段，可在 23:40 前签退，23:40 起不可签退。继续使用座位时，无需提前签退。</p><p><b>超时和到期自动处理</b>未签到超时释放当前时段，已签到的时段到期自动结束。页面每 30 秒更新一次记录。</p><p><b>取消预约</b>仅整单所有时段均未开始时可取消，开始后按签到、签退规则处理。</p></div>
      <template #footer><el-button @click="rulesOpen = false">知道了</el-button></template>
    </el-dialog>

    <el-dialog v-model="detailOpen" title="预约详情" width="520px" style="max-width: calc(100vw - 32px)" class="campus-booking-dialog">
      <template v-if="detailSlot">
        <div class="detail-heading"><strong>{{ detailSlot.booking.seatCode }}</strong><span class="status-badge" :class="`status-${detailSlot.status}`"><i />{{ detailSlot.statusLabel }}</span></div>
        <dl class="detail-list"><div><dt>预约单号</dt><dd>#{{ detailSlot.booking.id }}</dd></div><div><dt>预约日期</dt><dd>{{ bookingDateLabel(detailSlot.booking.bookingDate) }}</dd></div><div><dt>当前时段</dt><dd>{{ detailSlot.timeLabel }}</dd></div><div><dt>签到截止</dt><dd>{{ bookingClock(detailSlot.deadline) }}{{ detailSlot.deadline === detailSlot.end ? ' 前' : '' }}</dd></div><div><dt>实际签到</dt><dd>{{ detailSlot.checkinTime ? bookingClock(detailSlot.checkinTime) : '暂无记录' }}</dd></div><div><dt>实际签退</dt><dd>{{ detailSlot.checkoutTime ? bookingClock(detailSlot.checkoutTime) : '暂无记录' }}</dd></div><div v-if="detailSlot.booking.cancelReason"><dt>取消原因</dt><dd>{{ detailSlot.booking.cancelReason }}</dd></div></dl>
        <p class="detail-hint">{{ slotAction(detailSlot, now).hint }}</p>
        <p v-if="canCancelBooking(detailSlot.booking, now)" class="cancel-hint">取消整单会释放本单的全部 {{ detailSlot.booking.items.length }} 个时段。</p>
      </template>
      <template #footer><el-button v-if="detailSlot && canCancelBooking(detailSlot.booking, now)" v-hasPermi="['campus:booking:cancel']" type="danger" plain :disabled="busy" @click="handleCancel(detailSlot.booking)">取消整单</el-button><el-button @click="detailOpen = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup name="MyBooking">
import { computed, ref, reactive, onMounted, onUnmounted, onActivated, onDeactivated } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Refresh, InfoFilled, Clock, Calendar, OfficeBuilding, CircleCheck, ArrowRight, Warning } from "@element-plus/icons-vue";
import { listMyBookings, cancelMyBooking, checkInBookingItem, checkOutBookingItem } from "@/api/campus/seatBooking";
import { bookingStatuses, bookingClock, bookingDateLabel, flattenBookings, slotAction, canCancelBooking } from "@/utils/seatBooking";
import { checkPermi } from "@/utils/permission";
import SlotAction from "./components/SlotAction.vue";

const bookings = ref([]);
const total = ref(0);
const loading = ref(false);
const loadFailed = ref(false);
const now = ref(Date.now());
const statusFilter = ref("all");
const actionKey = ref(null);
const busy = computed(() => actionKey.value !== null);
const query = reactive({ pageNum: 1, pageSize: 6 });
const rulesOpen = ref(false);
const detailOpen = ref(false);
const detailKey = ref(null);
let requestNo = 0, clockTimer, refreshTimer;

const slots = computed(() => flattenBookings(bookings.value, now.value));
const visibleSlots = computed(() => slots.value.filter((slot) => statusFilter.value === "all" || slot.status === statusFilter.value));
const detailSlot = computed(() => slots.value.find((slot) => slot.key === detailKey.value));
const tabs = computed(() => [{ value: "all", label: "全部时段", count: slots.value.length }, ...bookingStatuses.map((status) => ({ ...status, count: slots.value.filter((slot) => slot.status === status.value).length }))]);
const featured = computed(() => {
  const active = slots.value.filter((slot) => ["0", "1", "unknown"].includes(slot.status) && slot.end > now.value);
  return active.sort((a, b) => (a.status === "1" ? 0 : a.start <= now.value ? 1 : 2) - (b.status === "1" ? 0 : b.start <= now.value ? 1 : 2) || a.start - b.start)[0];
});

function locationLabel(slot) {
  // 当前接口只保证座位编号，不根据编号编造楼层或靠窗区。
  return [slot.booking.areaName, slot.booking.floorNo != null ? `${slot.booking.floorNo} 层` : ""].filter(Boolean).join(" · ") || "校园自习座位";
}

async function loadBookings(silent = false) {
  if (busy.value) return;
  const no = ++requestNo;
  if (!silent) loading.value = true;
  try {
    const response = await listMyBookings({ ...query });
    if (no !== requestNo) return;
    bookings.value = response.rows || [];
    total.value = Number(response.total) || 0;
    now.value = Date.now();
    loadFailed.value = false;
    if (query.pageNum > 1 && !bookings.value.length && total.value) {
      query.pageNum = Math.ceil(total.value / query.pageSize);
      return loadBookings();
    }
  } catch {
    if (no === requestNo) loadFailed.value = true;
  } finally {
    if (no === requestNo) loading.value = false;
  }
}

function handleSizeChange() { query.pageNum = 1; statusFilter.value = "all"; loadBookings(); }
function openDetail(slot) { detailKey.value = slot.key; detailOpen.value = true; }

async function handleOperate(slot) {
  now.value = Date.now();
  const action = slotAction(slot, now.value);
  if (busy.value || loading.value || action.disabled || !checkPermi([action.permission])) return;
  actionKey.value = slot.key;
  let submitted = false;
  try {
    await ElMessageBox.confirm(
      action.type === "checkin" ? `请确认已到达 ${slot.booking.seatCode} 座位。签到仅对 ${slot.timeLabel} 生效。` : `确认提前离开 ${slot.booking.seatCode} 座位？签退后，${slot.timeLabel} 当前时段的座位将释放，其他人可以重新预约；后续时段保留。`,
      action.type === "checkin" ? "确认到场签到" : "确认提前签退",
      { confirmButtonText: action.type === "checkin" ? "确认签到" : "确认签退并释放", cancelButtonText: "再想想", closeOnClickModal: false, type: action.type === "checkout" ? "warning" : "info" },
    );
    const latest = slots.value.find((item) => item.key === slot.key);
    const freshAction = latest && slotAction(latest, Date.now());
    if (!freshAction || freshAction.disabled || freshAction.type !== action.type) {
      ElMessage.warning("可操作时间或预约状态已变化，请刷新后重试。");
      return;
    }
    submitted = true;
    await (action.type === "checkin" ? checkInBookingItem(slot.id) : checkOutBookingItem(slot.id));
    ElMessage.success(action.type === "checkin" ? "当前时段签到成功" : "签退成功，当前时段座位已释放，可供他人预约");
  } catch {
    // 取消确认不提交；接口错误由 request.js 统一提示。
  } finally {
    actionKey.value = null;
    if (submitted) await loadBookings();
  }
}

async function handleCancel(booking) {
  if (busy.value || !canCancelBooking(booking, Date.now()) || !checkPermi(["campus:booking:cancel"])) return;
  actionKey.value = `cancel-${booking.id}`;
  let submitted = false;
  try {
    const { value } = await ElMessageBox.prompt(`取消 ${booking.seatCode} 在 ${booking.bookingDate} 的整单预约？本单 ${booking.items.length} 个时段将全部释放。`, "取消整单预约", {
      confirmButtonText: "确认取消整单", cancelButtonText: "保留预约", inputType: "textarea", inputPlaceholder: "取消原因（选填，最多 200 字）", closeOnClickModal: false,
      inputValidator: (value) => (value || "").length <= 200 || "取消原因不能超过 200 字",
    });
    if (!canCancelBooking(booking, Date.now())) { ElMessage.warning("预约时段已开始，不能再取消整单。"); return; }
    submitted = true;
    await cancelMyBooking(booking.id, { cancelReason: (value || "").trim() });
    ElMessage.success("整单预约已取消");
    detailOpen.value = false;
  } catch {
    // 保留原有取消接口，错误由统一请求层处理。
  } finally {
    actionKey.value = null;
    if (submitted) await loadBookings();
  }
}

function startRefresh() {
  if (clockTimer) return;
  now.value = Date.now();
  loadBookings();
  clockTimer = setInterval(() => { now.value = Date.now(); }, 1000);
  refreshTimer = setInterval(() => { if (!document.hidden && !busy.value && !loading.value) loadBookings(true); }, 30000);
}
function stopRefresh() {
  clearInterval(clockTimer); clearInterval(refreshTimer);
  clockTimer = null; refreshTimer = null;
  ++requestNo; loading.value = false;
}
function refreshOnVisible() { if (!document.hidden && clockTimer && !busy.value) { now.value = Date.now(); loadBookings(true); } }
onMounted(() => { startRefresh(); document.addEventListener("visibilitychange", refreshOnVisible); });
onActivated(startRefresh);
onDeactivated(stopRefresh);
onUnmounted(() => { stopRefresh(); document.removeEventListener("visibilitychange", refreshOnVisible); });
</script>

<style scoped>
.my-booking-page,
:global(.campus-booking-dialog) {
  --booking-accent: #385573;
  --booking-ink: #20242b;
  --booking-muted: #626975;
  --booking-border: #e5e7eb;
  --booking-soft: #f1f4f7;
  --booking-art: #8996a6;
  --el-color-primary: #385573;
  --el-color-primary-light-3: #4b6785;
  --el-color-primary-light-9: #f1f4f7;
  --el-color-primary-dark-2: #2d445c;
  --el-text-color-primary: var(--booking-ink);
  --el-text-color-regular: var(--booking-ink);
  --el-text-color-secondary: var(--booking-muted);
  color: var(--booking-ink);
}
.my-booking-page { background: #fff; min-height: calc(100vh - 84px); padding: 32px; }
.booking-content { max-width: 1180px; margin: 0 auto; }
.page-heading, .heading-actions, .focus-heading, .focus-footer, .section-heading, .list-tools, .card-top, .card-seat, .card-footer, .pagination-row, .detail-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.page-heading { margin-bottom: 24px; }
.heading-title { display: flex; align-items: center; gap: 24px; min-width: 0; }
.heading-sketch { width: 148px; height: 56px; flex-shrink: 0; color: var(--booking-art); }
h1 { color: var(--booking-ink); font-size: 30px; font-weight: 650; letter-spacing: -1px; margin: 0; }
.heading-actions { gap: 10px; }
.heading-actions :deep(.el-icon), .rules-strip .el-icon { color: var(--booking-muted); }
.heading-actions .el-button { margin: 0; min-height: 38px; border-radius: 7px; background: #fff; }
.load-error { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; padding: 16px; color: #a43c2e; background: #fff0ec; border: 1px solid #f2d3cc; border-radius: 8px; font-size: 13px; }
.focus-card { display: grid; grid-template-columns: minmax(0, 1fr) 240px; background: #fff; border: 1px solid var(--booking-border); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 30px #20242b0a; }
.focus-main { padding: 30px 34px; min-width: 0; }
.focus-heading > span:first-child { display: flex; align-items: center; gap: 8px; color: var(--booking-muted); font-size: 13px; }
.status-badge { display: inline-flex; align-items: center; gap: 6px; border-radius: 5px; padding: 6px 9px; font-size: 12px; font-weight: 500; white-space: nowrap; }
.status-badge i { height: 5px; width: 5px; background: currentColor; border-radius: 50%; }
.status-0 { color: #8c590b; background: #fff4da; }
.status-1 { color: #08775d; background: #e6f5ef; }
.status-2, .status-unknown { color: #526278; background: #edf0f5; }
.status-3 { color: #b13f31; background: #fff0ec; }
.focus-main h2 { font-size: 28px; font-weight: 600; letter-spacing: -1px; margin: 24px 0 10px; line-height: 1.5; }
.place-label { margin: 0; color: var(--booking-muted); font-size: 13px; }
.seat-line { display: flex; align-items: center; gap: 24px; margin: 26px 0; }
.seat-line > strong { color: var(--booking-ink); font-size: clamp(28px, 3vw, 44px); letter-spacing: -1.5px; font-weight: 550; overflow-wrap: anywhere; }
.seat-line > div { border-left: 1px solid var(--booking-border); padding-left: 24px; flex-shrink: 0; }
.seat-line span, .seat-line b { display: block; }
.seat-line span { font-size: 12px; color: var(--booking-muted); margin-bottom: 9px; }
.seat-line b, .slot-card h3 { font-family: "Cascadia Code", Consolas, monospace; font-variant-numeric: tabular-nums; font-weight: 500; }
.seat-line b { font-size: 17px; }
.focus-footer { border-top: 1px solid var(--booking-border); padding-top: 23px; }
.focus-footer p { margin: 0; font-size: 13px; color: var(--booking-muted); line-height: 1.8; }
.focus-footer :deep(.slot-action) { min-height: 44px; padding: 12px 23px; flex-shrink: 0; }
.ticket { background: var(--booking-soft); border-left: 1px dashed var(--booking-border); padding: 38px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; }
.ticket > span { font-size: 13px; color: var(--booking-muted); }
.ticket > strong { font-size: 40px; font-family: Consolas, monospace; font-weight: 500; margin: 10px 0 18px; }
.ticket > i { width: 34px; height: 2px; background: var(--booking-art); }
.ticket p { color: var(--booking-muted); font-size: 12px; line-height: 1.8; margin: 15px 0 22px; }
.ticket-chair { font-size: 52px; color: var(--booking-art); margin-bottom: 22px; }
.ticket small { color: var(--booking-muted); font-size: 12px; }
.focus-empty { display: flex; align-items: center; gap: 20px; padding: 32px; border: 1px solid var(--booking-border); border-radius: 14px; background: #fff; }
.focus-empty > .el-icon { font-size: 38px; color: var(--booking-muted); }
.focus-empty h2 { font-size: 20px; margin: 0 0 10px; }
.focus-empty p { color: var(--booking-muted); font-size: 13px; line-height: 1.8; margin: 0; }
.section-heading { margin: 30px 0 5px; }
.section-heading h2 { color: var(--booking-ink); font-size: 20px; font-weight: 600; margin: 0; }
.section-heading > span, .page-count { font-size: 12px; color: var(--booking-muted); }
.status-filters { display: flex; gap: 24px; overflow-x: auto; min-width: 0; }
.status-filters button { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; background: none; border: 0; border-bottom: 2px solid transparent; padding: 18px 0 13px; color: var(--booking-muted); font-size: 13px; cursor: pointer; }
.status-filters button.active { color: var(--booking-accent); border-bottom-color: var(--booking-accent); font-weight: 600; }
.status-filters button span { font-size: 11px; background: var(--booking-soft); padding: 2px 6px; border-radius: 10px; }
.status-filters button:focus-visible { outline: 2px solid var(--booking-accent); outline-offset: -2px; }
.list-tools { margin-bottom: 18px; }
.page-count { white-space: nowrap; }
.slot-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.slot-card { background: #fff; border: 1px solid var(--booking-border); border-radius: 12px; padding: 22px 24px; min-width: 0; }
.card-top > span:first-child { font-size: 12px; color: var(--booking-muted); }
.card-seat { justify-content: flex-start; gap: 9px; margin: 20px 0 14px; flex-wrap: wrap; }
.card-seat > .el-icon { color: var(--booking-muted); }
.card-seat > strong { color: var(--booking-ink); font-size: 19px; overflow-wrap: anywhere; }
.card-seat > span { color: var(--booking-muted); font-size: 12px; margin-left: auto; }
.slot-card h3 { font-size: 22px; letter-spacing: -.5px; margin: 0; }
.slot-hint { min-height: 42px; font-size: 13px; color: var(--booking-muted); margin: 13px 0 0; line-height: 1.7; }
.card-footer { border-top: 1px solid var(--booking-border); padding-top: 16px; margin-top: 16px; flex-wrap: wrap; }
.card-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 10px; margin-left: auto; }
.cancel-booking-button { min-height: 40px; border-radius: 7px; }
.record-button { color: var(--booking-accent); font-size: 12px; min-height: 36px; }
.record-button .el-icon { margin-left: 5px; }
.finish-label { color: var(--booking-muted); font-size: 12px; }
.pagination-row { margin-top: 24px; flex-wrap: wrap; }
.pagination-row > span { font-size: 12px; color: var(--booking-muted); }
.pagination-row :deep(.el-pagination) { --el-color-primary: #385573; padding: 0; flex-wrap: wrap; gap: 8px; }
.rules-strip { display: flex; justify-content: center; flex-wrap: wrap; gap: 24px; padding: 30px 0 5px; color: var(--booking-muted); font-size: 12px; }
.rules-strip span { display: inline-flex; align-items: center; gap: 7px; }
.rules-list p { color: var(--booking-muted); font-size: 14px; line-height: 1.9; margin: 0 0 20px; }
.rules-list b { display: block; color: var(--booking-ink); font-weight: 600; margin-bottom: 4px; }
.detail-heading { margin-bottom: 24px; }
.detail-heading > strong { font-size: 30px; overflow-wrap: anywhere; }
.detail-list { margin: 0; }
.detail-list > div { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 20px; font-size: 13px; }
.detail-list dt { color: var(--booking-muted); flex-shrink: 0; }
.detail-list dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
.detail-hint, .cancel-hint { border-radius: 7px; padding: 14px 16px; font-size: 13px; line-height: 1.8; background: var(--booking-soft); color: var(--booking-muted); }
.cancel-hint { color: #9c4935; background: #fff3ed; }
:global(.campus-booking-dialog) { border-radius: 12px; padding: 24px; }
html.dark .my-booking-page,
:global(html.dark .campus-booking-dialog) {
  --booking-accent: #a9bed6;
  --booking-ink: #e7e9ed;
  --booking-soft: #252d37;
  --booking-art: #8293a8;
  --el-color-primary-light-3: #526c86;
  --el-color-primary-light-9: #252d37;
  --booking-muted: #a8adb8;
  --booking-border: #343942;
  color: var(--booking-ink);
}
html.dark .my-booking-page { background: var(--el-bg-color-page); }
html.dark .focus-card,
html.dark .focus-empty,
html.dark .slot-card { background: var(--el-bg-color-overlay); border-color: var(--booking-border); box-shadow: none; }
html.dark .heading-actions .el-button { background: var(--el-fill-color-blank); }
html.dark .focus-heading > span:first-child,
html.dark .focus-empty > .el-icon,
html.dark .card-seat > .el-icon { color: var(--booking-muted); }
html.dark .ticket { background: var(--booking-soft); border-color: var(--booking-border); }
html.dark .ticket > span,
html.dark .ticket p,
html.dark .ticket small,
html.dark .ticket-chair { color: var(--booking-muted); }
html.dark .ticket > i { background: var(--booking-art); }
html.dark .status-0 { color: #edc477; background: #3b3020; }
html.dark .status-1 { color: #8ed6b8; background: #20382d; }
html.dark .status-2,
html.dark .status-unknown { color: #becbdb; background: #2b333f; }
html.dark .status-3 { color: #f1ad9e; background: #3b2927; }
html.dark .status-filters button { color: var(--booking-muted); }
html.dark .status-filters button.active { color: var(--booking-accent); }
html.dark .status-filters button span { background: var(--booking-soft); }
html.dark .rules-list p,
html.dark .detail-list dt { color: var(--booking-muted); }
html.dark .rules-list b { color: var(--el-text-color-primary); }
html.dark .detail-hint { background: var(--booking-soft); color: var(--booking-muted); }
html.dark .cancel-hint,
html.dark .load-error { background: #3b2b25; color: #f0bca7; border-color: #6b4c3e; }
@media (max-width: 1200px) { .my-booking-page { padding: 26px; } .focus-card { grid-template-columns: minmax(0, 1fr) 205px; } .focus-main { padding: 27px; } .seat-line { gap: 18px; } .seat-line > div { padding-left: 18px; } .focus-footer { align-items: flex-start; flex-direction: column; } .page-count { display: none; } }
@media (max-width: 900px) { .slot-grid { grid-template-columns: 1fr; } .slot-hint { min-height: 0; } .seat-line { align-items: flex-start; flex-direction: column; } .seat-line > div { border: 0; padding: 0; } .section-heading > span { display: none; } }
@media (max-width: 600px) { .heading-title { gap: 16px; } .heading-sketch { width: 108px; height: 42px; } .my-booking-page { padding: 22px 16px; } .page-heading { flex-wrap: wrap; gap: 18px; } h1 { font-size: 27px; } .heading-actions { width: 100%; } .heading-actions .el-button { min-height: 40px; } .focus-card { display: block; } .focus-main { padding: 24px 22px; } .focus-main h2 { font-size: 25px; } .seat-line { flex-direction: row; align-items: center; flex-wrap: wrap; gap: 18px; } .seat-line > strong { font-size: 36px; } .seat-line > div { border: 0; padding: 0; } .seat-line b { font-size: 15px; } .focus-footer :deep(.slot-action) { width: 100%; } .ticket { border-left: 0; border-top: 1px dashed var(--booking-border); flex-direction: row; justify-content: space-between; padding: 18px 22px; gap: 12px; } .ticket > strong { font-size: 28px; margin: 0; } .ticket > span { font-size: 12px; white-space: nowrap; } .ticket p { font-size: 11px; margin: 0; text-align: right; } .ticket > i, .ticket-chair, .ticket small { display: none; } .status-filters { gap: 21px; } .status-filters button { font-size: 12px; gap: 5px; } .slot-card { padding: 20px; } .slot-card h3 { font-size: 20px; } .card-top { gap: 8px; } .card-top > span:first-child { font-size: 11px; } .card-seat > span { width: 100%; margin-left: 0; } .card-footer { gap: 8px; } .focus-empty { padding: 24px; align-items: flex-start; gap: 14px; } .focus-empty h2 { font-size: 18px; line-height: 1.7; } .rules-strip { justify-content: flex-start; gap: 16px; font-size: 11px; } .pagination-row :deep(.el-pagination__sizes) { margin-left: 0; } }
@media (prefers-reduced-motion: reduce) { .my-booking-page *, .my-booking-page *::before, .my-booking-page *::after { transition: none !important; animation: none !important; } }
</style>
