<template>
  <el-button
    v-if="!action.permission || permitted"
    class="slot-action"
    :class="{ 'slot-action--ready': !action.disabled }"
    :type="action.disabled ? 'default' : 'primary'"
    :disabled="action.disabled || busy"
    :loading="loading"
    :icon="action.type === 'checkin' ? Check : action.type === 'checkout' ? Right : undefined"
    @click="$emit('operate', slot)"
  >
    {{ action.label }}
  </el-button>
  <span v-else class="permission-hint">暂无{{ action.type === 'checkin' ? '签到' : '签退' }}权限</span>
</template>

<script setup>
import { computed } from "vue";
import { Check, Right } from "@element-plus/icons-vue";
import { slotAction } from "@/utils/seatBooking";
import { checkPermi } from "@/utils/permission";

const props = defineProps({
  slot: { type: Object, required: true },
  now: { type: Number, required: true },
  busy: Boolean,
  loading: Boolean,
});
defineEmits(["operate"]);
const action = computed(() => slotAction(props.slot, props.now));
const permitted = computed(() => checkPermi([action.value.permission]));
</script>

<style scoped>
.slot-action { min-height: 40px; border-radius: 7px; }
.slot-action--ready { --el-color-primary: #176c52; --el-color-primary-light-3: #3f896f; --el-color-primary-dark-2: #12583f; }
.permission-hint { color: var(--booking-muted, var(--el-text-color-secondary)); font-size: 12px; }
</style>
