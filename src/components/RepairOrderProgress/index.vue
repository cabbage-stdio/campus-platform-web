<template>
  <span class="repair-progress" :class="{ 'is-compact': compact }" :aria-label="`当前进度：${state.label}`">
    <span v-if="state.step >= 0" class="repair-progress-steps" role="list" aria-label="工单处理阶段">
      <span v-for="(label, index) in steps" :key="label" role="listitem" class="repair-progress-step" :class="{ done: index < state.step, current: index === state.step }" :aria-current="index === state.step ? 'step' : undefined"><i aria-hidden="true"><Check v-if="index < state.step" /></i><span>{{ label }}</span></span>
    </span>
    <span class="repair-progress-hint" :class="{ 'is-rework': isRework(order) }">{{ hint }}</span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { Check } from '@element-plus/icons-vue'
import { stateOf } from '@/views/campus/myOrder/order'
import { isRework } from '@/utils/repairOrder'
const props = defineProps({ order: { type: Object, required: true }, compact: Boolean, technician: Boolean })
const steps = ['已提交', '已派单', '处理中', '待确认', '已完成']
const state = computed(() => stateOf(props.order))
const hint = computed(() => {
  if (!props.technician) return state.value.hint
  if (isRework(props.order)) return String(props.order.status) === '1'
    ? '返修工单已派给你，请确认接单后继续处理。'
    : '报修人反馈未修好，请查看反馈并继续维修。'
  return {
    0: '工单尚未派单。',
    1: '工单已派给你，请确认接单后开始维修。',
    2: '请完成维修并提交处理说明和维修结果。',
    3: '维修结果已提交，等待报修人确认。',
    4: '报修人已确认修好，本次工单已完成。',
    5: '工单已取消，无需继续处理。',
    6: '工单已驳回，无需处理。',
  }[props.order.status] || '请查看工单详情。'
})
</script>

<style scoped>
.repair-progress{display:block;min-width:0;margin:20px 0;color:var(--repair-muted,#626975)}
.repair-progress-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding-top:3px}
.repair-progress-step{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:11px;line-height:1.5;text-align:center}
.repair-progress-step:before{content:'';position:absolute;right:50%;top:7px;width:100%;height:1px;background:var(--repair-line,#e5e7eb)}
.repair-progress-step:first-child:before{display:none}.repair-progress-step>i{position:relative;z-index:1;display:grid;place-items:center;width:15px;height:15px;border:1px solid var(--repair-line,#e5e7eb);border-radius:50%;background:var(--repair-surface,#fff);box-shadow:0 0 0 4px var(--repair-surface,#fff)}
.repair-progress-step>i>svg{width:10px;height:10px}.repair-progress-step.done{color:var(--repair-accent,#385573)}.repair-progress-step.done>i{border-color:var(--repair-accent,#385573);background:var(--repair-soft,#f1f4f7)}.repair-progress-step.current{color:var(--repair-accent,#385573);font-weight:600}.repair-progress-step.current>i{border:4px solid var(--repair-accent,#385573)}.repair-progress-step.done:before,.repair-progress-step.current:before{background:var(--repair-art,#8996a6)}
.repair-progress-hint{display:block;margin-top:14px;font-size:12px;line-height:1.8;white-space:normal}.repair-progress-hint.is-rework{color:var(--repair-amber,#8e5b0b)}
.is-compact{margin:17px 0 14px}.is-compact .repair-progress-step{font-size:10px;gap:6px}.is-compact .repair-progress-hint{font-size:11px;margin-top:11px}
</style>
