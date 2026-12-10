<template>
  <section class="order-timeline" aria-label="工单时间线与维修记录">
    <header class="timeline-heading"><div><h3>工单时间线</h3><span v-if="events.length">{{ events.length }} 条动态 · {{ repairs }} 次维修提交</span></div><div class="timeline-filters" role="group" aria-label="筛选工单记录"><button type="button" :class="{ active: mode === 'all' }" :aria-pressed="mode === 'all'" @click="mode = 'all'">全部动态</button><button type="button" :class="{ active: mode === 'repair' }" :aria-pressed="mode === 'repair'" @click="mode = 'repair'">维修记录</button></div></header>
    <ol v-if="visible.length" class="timeline-events">
      <li v-for="(event, index) in visible" :key="event.key" :class="[`event-${event.tone}`, { 'is-latest': index === visible.length - 1 }]">
        <span class="timeline-marker" aria-hidden="true"><component :is="icons[event.actionType] || Document" /></span>
        <article class="event-card"><div class="event-heading"><h4>{{ event.repairRound ? `第 ${event.repairRound} 次维修提交` : event.label }}</h4><span v-if="index === visible.length - 1" class="latest-label">最新</span><time>{{ orderTime(event.createTime) }}</time></div><p class="event-operator"><el-icon><User /></el-icon>{{ event.operatorName || '操作人未记录' }}</p><p class="event-content">{{ event.content || '未填写操作说明' }}</p></article>
      </li>
    </ol>
    <div v-else class="timeline-empty"><el-icon><Clock /></el-icon><p>{{ mode === 'repair' && events.length ? '暂无维修处理记录' : Array.isArray(order.logs) ? '暂无操作记录' : '暂未获取操作记录' }}</p><el-button v-if="!Array.isArray(order.logs)" link @click="$emit('reload')">重新加载详情</el-button></div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { Document, User, Clock, Plus, Tools, Check, Refresh, Close, Switch, Finished } from '@element-plus/icons-vue'
import { repairTimeline } from '@/utils/repairOrderTimeline'
import { orderTime } from '@/views/campus/myOrder/order'
const props = defineProps({ order: { type: Object, required: true } })
defineEmits(['reload'])
const mode = ref('all')
watch(() => props.order.id, () => { mode.value = 'all' })
const events = computed(() => repairTimeline(props.order.logs))
const visible = computed(() => mode.value === 'repair' ? events.value.filter(event => event.isRepairRecord) : events.value)
const repairs = computed(() => events.value.filter(event => event.actionType === 'REPAIR').length)
const icons = { SUBMIT: Plus, DISPATCH: User, REASSIGN: Switch, ACCEPT: Check, RETURN: Refresh, REPAIR: Tools, REOPEN: Refresh, CONFIRM: Finished, CANCEL: Close, REJECT: Close }
</script>

<style scoped>
.order-timeline{padding:24px 0 4px;border-top:1px solid var(--repair-line,#e5e7eb);color:var(--repair-ink,#20242b)}
.timeline-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:23px}.timeline-heading h3{font-size:16px;margin:0 0 7px;font-weight:600}.timeline-heading>div>span{font-size:11px;color:var(--repair-muted,#626975)}
.timeline-filters{display:flex;gap:3px;flex-shrink:0;background:var(--repair-bg,#fff);border:1px solid var(--repair-line,#e5e7eb);border-radius:7px;padding:3px}.timeline-filters button{min-height:32px;padding:5px 10px;font:inherit;font-size:12px;border:0;border-radius:4px;background:none;color:var(--repair-muted,#626975);cursor:pointer}.timeline-filters button.active{color:var(--repair-accent,#385573);background:var(--repair-surface,#fff);font-weight:600}.timeline-filters button:focus-visible{outline:2px solid var(--repair-accent,#385573);outline-offset:2px}
.timeline-events{list-style:none;margin:0;padding:0}.timeline-events>li{position:relative;padding:0 0 20px 42px;--event-color:var(--repair-accent,#385573)}.timeline-events>li:before{content:'';position:absolute;left:13px;top:26px;bottom:0;border-left:1px solid var(--repair-line,#e5e7eb)}.timeline-events>li:last-child:before{display:none}.timeline-events>li.event-amber{--event-color:var(--repair-amber,#8e5b0b)}.timeline-events>li.event-red{--event-color:var(--repair-red,#b34c40)}.timeline-events>li.event-gray{--event-color:var(--repair-muted,#626975)}
.timeline-marker{position:absolute;left:0;top:0;display:grid;place-items:center;height:28px;width:28px;border:1px solid var(--repair-line,#e5e7eb);background:var(--repair-surface,#fff);color:var(--event-color);border-radius:50%;z-index:1}.timeline-marker>svg{width:14px;height:14px}.event-card{padding:14px 16px;background:var(--repair-bg,#fff);border:1px solid var(--repair-line,#e5e7eb);border-radius:9px}.is-latest .event-card{border-left:2px solid var(--event-color)}.event-heading{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.event-heading h4{font-size:13px;font-weight:600;margin:0}.event-heading time{margin-left:auto;font-size:11px;color:var(--repair-muted,#626975)}.latest-label{font-size:10px;line-height:1.6;padding:1px 6px;color:var(--repair-accent,#385573);background:var(--repair-soft,#f1f4f7);border-radius:3px}.event-operator{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--repair-muted,#626975);margin:10px 0 0}.event-content{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0 0;font-size:13px;line-height:1.85}.timeline-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px 15px;color:var(--repair-muted,#626975);font-size:13px;gap:8px}.timeline-empty>.el-icon{font-size:25px}.timeline-empty p{margin:0}
@media(max-width:600px){.timeline-heading{flex-wrap:wrap}.timeline-filters{width:100%}.timeline-filters button{flex:1;min-height:40px}.timeline-events>li{padding-left:35px}.event-card{padding:13px}.event-heading time{width:100%;margin:2px 0 0}.event-content{font-size:12px}.order-timeline{padding-top:20px}}
</style>
