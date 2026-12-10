<template>
  <span class="repair-status-group">
    <span class="repair-status" :class="`repair-status--${tone}`"><i aria-hidden="true" />{{ label }}</span>
    <span v-if="isRework(order)" class="repair-status repair-status--amber">{{ reworkLabel(order) }}</span>
  </span>
</template>

<script setup>
import { computed, inject, ref } from 'vue'
import { isRework, reworkLabel } from '@/utils/repairOrder'
import { stateOf } from '@/views/campus/myOrder/order'
import '@/assets/styles/campusRepair.scss'

const props = defineProps({ order: { type: Object, required: true } })
const repair_order_status = inject('repair-order-statuses', ref([]))
const label = computed(() => repair_order_status.value.find(item => String(item.value) === String(props.order.status))?.label || stateOf(props.order).label)
const tone = computed(() => ({ 0: 'amber', 1: 'green', 2: 'green', 3: 'amber', 4: 'green', 5: 'gray', 6: 'red' })[props.order.status] || 'gray')
</script>

<style scoped>
.repair-status-group{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px}
.repair-status{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border-radius:5px;font-size:11px;font-weight:500;line-height:1.4;color:var(--repair-muted,#626975);background:var(--repair-soft,#f1f4f7);white-space:nowrap}
.repair-status>i{width:4px;height:4px;border-radius:50%;background:currentColor}
.repair-status--green{color:var(--repair-success,#176c52);background:var(--repair-success-bg,#edf5f0)}
.repair-status--amber{color:var(--repair-amber,#8e5b0b);background:var(--repair-amber-bg,#fff4dd)}
.repair-status--red{color:var(--repair-red,#b34c40);background:var(--repair-red-bg,#fff0ec)}
.repair-status--gray{background:var(--repair-neutral,#f4f5f7)}
</style>
