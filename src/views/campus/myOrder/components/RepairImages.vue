<template>
  <div class="repair-upload">
    <el-upload
      v-model:file-list="files"
      :http-request="upload"
      :before-upload="beforeUpload"
      :on-success="uploaded"
      :on-remove="changed"
      :on-preview="preview"
      :on-exceed="exceeded"
      :on-error="uploadFailed"
      :limit="5"
      :disabled="disabled"
      accept="image/jpeg,image/png"
      list-type="picture-card"
      multiple
      :class="{ full: files.length >= 5 }"
    >
      <div class="upload-add"><el-icon><Plus /></el-icon><span>添加照片</span></div>
    </el-upload>
    <p class="upload-tip">最多 5 张，每张不超过 5MB，支持 JPG、PNG。{{ tip }}</p>
    <el-dialog v-model="previewOpen" title="照片预览" width="min(760px, 94vw)" append-to-body>
      <img :src="previewUrl" alt="照片预览" class="preview-image" />
    </el-dialog>
  </div>
</template>

<script setup>
import {
  Plus
} from "@element-plus/icons-vue";
import {
  uploadRepairImage
} from "@/api/campus/myOrder";

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  },
  disabled: Boolean,
  tip: {
    type: String,
    default: "可拍摄故障细节和所在位置。"
  }
});
const emit = defineEmits(["update:modelValue", "busy"]);
const {
  proxy
} = getCurrentInstance();
const files = ref([]);
const pending = ref(0);
const previewOpen = ref(false);
const previewUrl = ref("");

watch(() => props.modelValue, value => {
  if (!value.length && !pending.value && files.value.every(file => file.status !== "uploading"))
    files.value = [];
});

function beforeUpload(file) {
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    proxy.$modal.msgWarning("请选择 JPG 或 PNG 图片");
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    proxy.$modal.msgWarning("每张图片不能超过5MB");
    return false;
  }
  return true;
}

async function upload(options) {
  pending.value++;
  emit("busy", true);
  try {
    const result = await uploadRepairImage(options.file);
    if (!result.fileName || !result.url) throw new Error("上传接口未返回图片地址");
    return result;
  } finally {
    pending.value--;
    emit("busy", pending.value > 0);
  }
}

function uploaded(result, file) {
  file.url = result.url;
  changed();
}

function changed() {
  emit("update:modelValue", files.value.filter(file => file.status === "success" && file.response
    ?.fileName).map(file => ({
    fileName: file.response.originalFilename || file.name,
    fileUrl: file.response.fileName,
    fileSize: file.size,
    mimeType: file.raw?.type || "image/jpeg",
    url: file.url,
  })));
}

function preview(file) {
  previewUrl.value = file.url;
  previewOpen.value = true;
}

function exceeded() {
  proxy.$modal.msgWarning("最多上传5张照片");
}

function uploadFailed() {
  proxy.$modal.msgError("图片上传失败，请重新选择图片");
}
</script>

<style scoped>
.upload-add {
  display: grid;
  justify-items: center;
  gap: 5px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.upload-add .el-icon {
  font-size: 22px;
}

.upload-tip {
  margin: 10px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.preview-image {
  display: block;
  max-width: 100%;
  max-height: 70vh;
  margin: auto;
}

:deep(.el-upload--picture-card),
:deep(.el-upload-list__item) {
  width: 88px;
  height: 88px;
  border-radius: 8px;
}

:deep(.full .el-upload--picture-card) {
  display: none;
}
</style>
