<template>
  <div v-if="images.length" class="photos">
    <el-image
      v-for="(url, index) in images" :key="url" :src="url" :alt="`${label}${index + 1}`"
      fit="cover" :preview-src-list="images" :initial-index="index" preview-teleported
    >
      <template #error><span class="image-error">图片暂不可用</span></template>
    </el-image>
  </div>
  <p v-else class="no-photo">未上传{{ label }}</p>
</template>

<script setup>
defineProps({
  images: {
    type: Array,
    default: () => []
  },
  label: {
    type: String,
    default: "现场照片"
  }
});
</script>

<style scoped>
.photos {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.photos .el-image {
  width: 100px;
  height: 100px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  cursor: pointer;
}

.image-error {
  display: grid;
  place-items: center;
  height: 100%;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.no-photo {
  padding: 18px;
  margin: 0;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  text-align: center;
  font-size: 13px;
}
</style>
