<template>
  <section v-if="hasFeedback(order)" class="order-feedback" aria-label="最近一次未修好反馈">
    <header class="feedback-heading">
      <h3>最近一次未修好反馈</h3>
      <el-tag v-if="isRework(order)" type="danger" size="small">
        {{ reworkLabel(order) }}
      </el-tag>
    </header>
    <p v-if="order.feedbackTime" class="feedback-time">反馈时间：{{ timeLabel }}</p>
    <p class="feedback-reason">{{ order.feedbackReason || "未填写反馈原因" }}</p>
    <p class="photo-label">本次反馈照片</p>
    <div v-if="images.length" class="feedback-photos">
      <el-image
        v-for="(url, index) in images"
        :key="url"
        :src="url"
        :alt="`反馈照片${index + 1}`"
        fit="cover"
        :preview-src-list="images"
        :initial-index="index"
        preview-teleported
      >
        <template #error><span class="photo-error">图片暂不可用</span></template>
      </el-image>
    </div>
    <p v-else class="feedback-empty">本次反馈未上传照片，可参考原始报修照片。</p>
  </section>
</template>

<script setup>
import { computed } from "vue";
import { feedbackImages, hasFeedback, isRework, reworkLabel } from "@/utils/repairOrder";

const props = defineProps({
  order: { type: Object, required: true },
  timeLabel: { type: String, default: "—" },
});
const images = computed(() => feedbackImages(props.order));
</script>

<style scoped>
.order-feedback {
  margin: 20px 0;
  padding: 18px;
  border: 1px solid var(--el-color-warning-light-7);
  border-left: 3px solid var(--el-color-warning);
  border-radius: 8px;
  background: var(--el-color-warning-light-9);
  color: var(--el-text-color-primary);
}
.feedback-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.feedback-heading h3 { margin: 0; font-size: 15px; }
.feedback-time, .feedback-empty {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.7;
  margin: 10px 0 0;
}
.feedback-reason {
  margin: 14px 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 14px;
  line-height: 1.8;
}
.photo-label { margin: 0 0 10px; font-size: 13px; }
.feedback-photos { display: flex; flex-wrap: wrap; gap: 10px; }
.feedback-photos .el-image {
  width: 100px;
  height: 100px;
  border-radius: 6px;
  border: 1px solid var(--el-border-color-lighter);
  cursor: pointer;
}
.photo-error {
  display: grid;
  place-items: center;
  height: 100%;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}
</style>
