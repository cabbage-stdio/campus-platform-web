<template>
  <div
    class="technician-page campus-repair-page"
    :class="{ 'detail-open': mobileDetail }"
  >
    <RepairPageHeader title="维修工单" :icon="Tools">
      <el-button
        class="refresh-button"
        :icon="Refresh"
        :loading="loading || countsLoading"
        :disabled="busy"
        @click="refreshAll"
        >刷新</el-button
      >
    </RepairPageHeader>

    <section class="stage-board" aria-label="维修任务状态筛选">
      <button
        v-for="item in tabs"
        :key="item.value"
        type="button"
        class="stage-card"
        :class="[`tone-${item.tone}`, { active: status === item.value }]"
        :aria-pressed="status === item.value"
        :disabled="busy"
        :title="stageTitle(item)"
        @click="changeStatus(item.value)"
      >
        <span class="stage-icon"
          ><el-icon><component :is="item.icon" /></el-icon
        ></span>
        <span class="stage-body">
          <span class="stage-label">{{ item.label }}</span>
          <span class="stage-count">{{ stageCount(item) }}</span>
        </span>
      </button>
    </section>

    <section class="workbench">
      <el-form class="task-search repair-search-bar" label-position="left" :model="filters" @submit.prevent="search">
        <el-form-item label="报修对象" class="search-field">
        <el-input
          v-model.trim="filters.reportedItemName"
          aria-label="报修对象"
          placeholder="输入对象名称"
          :prefix-icon="Search"
          clearable
          :disabled="busy"
        />
        </el-form-item>
        <el-form-item label="工单编号" class="order-field">
        <el-input
          v-model.trim="filters.orderNo"
          aria-label="工单编号"
          placeholder="输入完整编号"
          clearable
          :disabled="busy"
        />
        </el-form-item>
        <el-form-item label="故障分类" class="type-field">
        <el-select
          v-model="filters.faultType"
          aria-label="故障分类"
          placeholder="全部分类"
          clearable
          :disabled="busy"
        >
          <el-option
            v-for="item in repair_fault_typ"
            :key="item.value"
            :value="item.value"
            :label="item.label"
          />
        </el-select>
        </el-form-item>
        <div class="search-actions repair-search-actions">
          <el-button type="primary" :icon="Search" native-type="submit" :disabled="busy"
            >查询</el-button
          ><el-button :icon="Refresh" :disabled="busy" @click="resetSearch">重置</el-button>
        </div>
      </el-form>

      <div class="workspace-columns" :class="{ 'mobile-detail': mobileDetail }">
        <aside
          class="task-list-panel"
          aria-label="维修任务列表"
          v-loading="loading"
        >
          <div class="list-caption">
            <h2>{{ activeLabel }}</h2>
            <span class="list-total">{{
              loadFailed ? "加载失败" : `${total} 个任务`
            }}</span>
          </div>

          <div v-if="loadFailed" class="list-empty list-error" role="status">
            <el-icon><WarningFilled /></el-icon>
            <p>任务加载失败</p>
            <el-button size="small" @click="loadOrders()">重新加载</el-button>
          </div>
          <div v-else-if="orders.length" class="task-list">
            <button
              v-for="order in orders"
              :key="order.id"
              type="button"
              class="task-item"
              :class="{ selected: String(selectedId) === String(order.id) }"
              :aria-pressed="String(selectedId) === String(order.id)"
              :disabled="busy || loading"
              @click="selectOrder(order)"
            >
              <span class="task-item-top">
                <span class="task-code">{{
                  order.orderNo || `工单 #${order.id}`
                }}</span>
                <RepairOrderStatus :order="order" />
              </span>
              <strong class="task-title">{{
                order.reportedItemName || "报修工单"
              }}</strong>
              <span class="task-location"
                ><el-icon><Location /></el-icon
                ><span>{{ orderLocation(order) }}</span></span
              >
              <span class="task-item-bottom">
                <span class="fault-chip">{{
                  faultLabel(order.faultType)
                }}</span>
                <time>{{
                  orderTime(order.dispatchTime || order.createTime)
                }}</time>
              </span>
              <RepairOrderProgress :order="order" compact technician />
            </button>
          </div>
          <div v-else-if="!loading" class="list-empty">
            <el-icon><Box /></el-icon>
            <p>{{ hasFilters ? "没有符合条件的任务" : "暂无任务" }}</p>
          </div>

          <div v-if="total > 0" class="list-pagination">
            <el-pagination
              small
              background
              layout="prev, pager, next"
              :pager-count="5"
              :page-size="pageSize"
              :total="total"
              :current-page="page"
              :disabled="busy || loading"
              @current-change="changePage"
            />
          </div>
        </aside>

        <main
          ref="detailPanel"
          class="task-detail-panel"
          v-loading="detailLoading"
          aria-label="任务详情"
        >
          <button
            type="button"
            class="back-to-list"
            :disabled="busy"
            @click="mobileDetail = false"
          >
            <el-icon><ArrowLeft /></el-icon>返回列表
          </button>

          <div
            v-if="detailFailed"
            class="state-block detail-state"
            role="status"
          >
            <el-icon><WarningFilled /></el-icon>
            <p>详情加载失败</p>
            <el-button
              size="small"
              plain
              type="primary"
              @click="loadDetail(selectedId)"
              >重新加载</el-button
            >
          </div>

          <template v-else-if="detail && !detailLoading">
            <div class="detail-scroll">
              <header class="detail-heading">
                <div class="detail-topline">
                  <span class="order-code">{{
                    detail.orderNo || `工单 #${detail.id}`
                  }}</span>
                  <RepairOrderStatus :order="detail" />
                </div>
                <h2>{{ detail.reportedItemName || "报修工单" }}</h2>
                <p class="detail-location">
                  <el-icon><Location /></el-icon
                  ><span>{{ orderLocation(detail) }}</span>
                </p>
              </header>

              <RepairOrderProgress :order="detail" technician />
              <div class="meta-grid">
                <div class="meta-card">
                  <span class="meta-icon"
                    ><el-icon><User /></el-icon
                  ></span>
                  <span class="meta-body">
                    <span class="meta-label">报修人</span>
                    <strong class="meta-value">{{
                      detail.reporterName ||
                      (detail.reporterId != null
                        ? `用户 #${detail.reporterId}`
                        : "未提供")
                    }}</strong>
                  </span>
                </div>
                <div class="meta-card">
                  <span class="meta-icon"
                    ><el-icon><Phone /></el-icon
                  ></span>
                  <span class="meta-body">
                    <span class="meta-label">联系电话</span>
                    <a v-if="phoneLink" class="meta-value" :href="phoneLink">{{
                      detail.contactPhone
                    }}</a>
                    <strong v-else class="meta-value">{{
                      detail.contactPhone || "未提供"
                    }}</strong>
                  </span>
                </div>
                <div class="meta-card">
                  <span class="meta-icon"
                    ><el-icon><Operation /></el-icon
                  ></span>
                  <span class="meta-body">
                    <span class="meta-label">故障分类</span>
                    <strong class="meta-value">{{
                      faultLabel(detail.faultType)
                    }}</strong>
                  </span>
                </div>
                <div class="meta-card">
                  <span class="meta-icon"
                    ><el-icon><Calendar /></el-icon
                  ></span>
                  <span class="meta-body">
                    <span class="meta-label">派单时间</span>
                    <strong class="meta-value">{{
                      orderTime(detail.dispatchTime)
                    }}</strong>
                  </span>
                </div>
              </div>

              <RepairOrderFeedback
                :order="detail"
                :time-label="orderTime(detail.feedbackTime)"
              />

              <section class="detail-section">
                <div class="section-heading">
                  <span class="section-icon"
                    ><el-icon><Document /></el-icon
                  ></span>
                  <h3>报修信息</h3>
                </div>
                <p class="description-text">
                  {{ detail.description || "未填写故障描述" }}
                </p>
                <OrderPhotos
                  v-if="reportPhotoList.length"
                  :images="reportPhotoList"
                  label="报修照片"
                />
              </section>

              <section
                v-if="hasPreviousResult"
                class="detail-section previous-result"
              >
                <div class="section-heading">
                  <span class="section-icon"
                    ><el-icon><EditPen /></el-icon
                  ></span>
                  <h3>上次维修</h3>
                </div>
                <p class="description-text">
                  {{ detail.repairResult || "未填写维修结果" }}
                </p>
                <p class="section-note" v-if="detail.repairFinishTime">
                  提交于 {{ orderTime(detail.repairFinishTime) }}
                </p>
                <OrderPhotos
                  v-if="previousPhotoList.length"
                  :images="previousPhotoList"
                  label="维修照片"
                />
              </section>

              <section
                v-if="String(detail.status) === '2'"
                class="result-editor"
              >
                <div class="editor-heading">
                  <span class="editor-icon"
                    ><el-icon><EditPen /></el-icon
                  ></span>
                  <h3>
                    {{ isRework(detail) ? "提交本次返修结果" : "填写维修结果" }}
                  </h3>
                </div>
                <el-form label-position="top" @submit.prevent="submitResult">
                  <el-form-item label="处理说明" required :error="resultError">
                    <el-input
                      v-model="repairResult"
                      type="textarea"
                      :rows="4"
                      maxlength="2000"
                      show-word-limit
                      placeholder="填写处理措施和维修结果"
                      :disabled="saving"
                      @input="resultError = ''"
                    />
                  </el-form-item>
                  <el-form-item label="维修照片（选填）">
                    <RepairImages
                      :key="selectedId"
                      v-model="repairPhotos"
                      :disabled="saving"
                      tip=""
                      @busy="uploading = $event"
                    />
                  </el-form-item>
                </el-form>
              </section>

              <RepairOrderTimeline :order="detail" @reload="refreshAll" />

              <div v-if="detail.remark" class="order-remark">
                <strong>{{
                  String(detail.status) === "6" ? "驳回原因" : "备注"
                }}</strong>
                <p>{{ detail.remark }}</p>
              </div>
            </div>

            <footer
              v-if="['1', '2'].includes(String(detail.status))"
              class="detail-actions"
            >
              <el-button
                v-if="String(detail.status) === '1'"
                v-hasPermi="['campus:order:technician:accept']"
                type="primary"
                :icon="Select"
                :loading="accepting"
                :disabled="busy"
                @click="acceptOrder"
                >确认接单</el-button
              >
              <el-button
                v-if="String(detail.status) === '2'"
                v-hasPermi="['campus:order:technician:repair']"
                type="primary"
                :icon="CircleCheck"
                :loading="saving"
                :disabled="uploading || accepting"
                @click="submitResult"
                >提交维修结果</el-button
              >
            </footer>
          </template>

          <div v-else-if="!detailLoading" class="detail-placeholder">
            <span class="placeholder-icon"
              ><el-icon><Tickets /></el-icon
            ></span>
            <p>{{ loadFailed ? "暂无详情" : "从左侧选择工单" }}</p>
          </div>
        </main>
      </div>
    </section>
  </div>
</template>

<script setup name="TechnicianOrder">
import RepairPageHeader from "@/components/RepairPageHeader/index.vue";
import RepairOrderStatus from "@/components/RepairOrderStatus/index.vue";
import RepairOrderProgress from "@/components/RepairOrderProgress/index.vue";
import RepairOrderTimeline from "@/components/RepairOrderTimeline/index.vue";

import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
} from "vue";
import { onBeforeRouteLeave } from "vue-router";
import {
  Refresh,
  Search,
  Location,
  ArrowLeft,
  Select,
  CircleCheck,
  Bell,
  Box,
  Calendar,
  CollectionTag,
  Clock,
  Document,
  EditPen,
  Operation,
  Phone,
  Tickets,
  Tools,
  User,
  WarningFilled,
} from "@element-plus/icons-vue";
import {
  listTechnicianOrders,
  getTechnicianOrder,
  acceptTechnicianOrder,
  submitRepairResult,
} from "@/api/campus/technicianOrder";
import {
  orderLocation,
  orderTime,
  orderImages,
  attachmentPayload,
} from "../myOrder/order";
import { isRework } from "@/utils/repairOrder";
import RepairOrderFeedback from "@/components/RepairOrderFeedback/index.vue";
import OrderPhotos from "../myOrder/components/OrderPhotos.vue";
import RepairImages from "../myOrder/components/RepairImages.vue";

const { proxy } = getCurrentInstance();
const { repair_fault_typ, repair_order_status } = proxy.useDict(
  "repair_fault_typ",
  "repair_order_status",
);
provide("repair-order-statuses", repair_order_status);
const stages = [
  { value: "1", label: "待接单", icon: Bell, tone: "amber" },
  { value: "2", label: "处理中", icon: Tools, tone: "blue" },
  { value: "3", label: "待确认", icon: Clock, tone: "violet" },
  { value: "4", label: "已完成", icon: CircleCheck, tone: "green" },
];
const tabs = [
  ...stages,
  { value: "", label: "全部任务", icon: CollectionTag, tone: "slate" },
];
const status = ref("1");
const counts = reactive({ 1: null, 2: null, 3: null, 4: null });
const countsLoading = ref(false);
const countsFailed = ref(false);
const filters = reactive({ reportedItemName: "", orderNo: "", faultType: "" });
const appliedFilters = ref({});
const page = ref(1);
const pageSize = 8;
const total = ref(0);
const orders = ref([]);
const loading = ref(false);
const loadFailed = ref(false);
const selectedId = ref(null);
const detail = ref(null);
const detailPanel = ref(null);
const detailLoading = ref(false);
const detailFailed = ref(false);
const mobileDetail = ref(false);
const accepting = ref(false);
const saving = ref(false);
const uploading = ref(false);
const repairResult = ref("");
const repairPhotos = ref([]);
const resultError = ref("");
let listRequest = 0;
let detailRequest = 0;
let countsRequest = 0;
let disposed = false;
const busy = computed(() => accepting.value || saving.value || uploading.value);
const dirty = computed(() =>
  Boolean(repairResult.value.trim() || repairPhotos.value.length),
);
const activeLabel = computed(
  () => tabs.find((item) => item.value === status.value)?.label || "全部任务",
);
const hasFilters = computed(() =>
  Object.values(appliedFilters.value).some(Boolean),
);
const allCount = computed(() => {
  const values = stages.map((item) => counts[item.value]);
  if (values.some((value) => value == null)) return null;
  return values.reduce((sum, value) => sum + Number(value), 0);
});
const reportPhotoList = computed(() =>
  detail.value ? orderImages(detail.value, "0") : [],
);
const previousPhotoList = computed(() =>
  detail.value ? orderImages(detail.value, "1") : [],
);
const hasPreviousResult = computed(() =>
  Boolean(
    detail.value?.repairResult ||
    detail.value?.repairFinishTime ||
    previousPhotoList.value.length,
  ),
);
const phoneLink = computed(() =>
  /^[+\d\s()-]{6,30}$/.test(detail.value?.contactPhone || "")
    ? `tel:${detail.value.contactPhone.replace(/[\s()-]/g, "")}`
    : "",
);
function stageCount(item) {
  if (countsLoading.value) return "…";
  const value = item.value ? counts[item.value] : allCount.value;
  return value == null ? "—" : value;
}
function stageTitle(item) {
  if (!item.value) return "全部任务数量";
  return countsFailed.value && counts[item.value] == null
    ? "数量暂不可用，刷新后重试"
    : "该状态任务总数";
}
function faultLabel(value) {
  return (
    repair_fault_typ.value.find((item) => String(item.value) === String(value))
      ?.label ||
    value ||
    "未分类"
  );
}
function resetDraft() {
  repairResult.value = "";
  repairPhotos.value = [];
  resultError.value = "";
}
async function mayLeaveDraft() {
  if (busy.value) return false;
  if (!dirty.value) return true;
  try {
    await proxy.$modal.confirm(
      "维修结果尚未提交，离开会清空本次填写的内容，是否继续？",
    );
    return true;
  } catch {
    return false;
  }
}
async function loadCounts() {
  const request = ++countsRequest;
  countsLoading.value = true;
  const results = await Promise.allSettled(
    stages.map((item) =>
      listTechnicianOrders(
        { status: item.value, pageNum: 1, pageSize: 1 },
        { silent: true },
      ),
    ),
  );
  if (disposed || request !== countsRequest) return;
  countsFailed.value = false;
  results.forEach((result, index) => {
    const value =
      result.status === "fulfilled" ? Number(result.value.total) : NaN;
    counts[stages[index].value] =
      Number.isFinite(value) && value >= 0 ? value : null;
    if (counts[stages[index].value] == null) countsFailed.value = true;
  });
  countsLoading.value = false;
}
async function loadDetail(id) {
  const request = ++detailRequest;
  selectedId.value = id;
  detail.value = null;
  detailFailed.value = false;
  resetDraft();
  if (id == null) {
    detailLoading.value = false;
    return;
  }
  detailLoading.value = true;
  try {
    const response = await getTechnicianOrder(id);
    if (disposed || request !== detailRequest) return;
    if (!response.data || String(response.data.id) !== String(id))
      throw new Error("详情数据不完整");
    detail.value = response.data;
    detailPanel.value?.querySelector(".detail-scroll")?.scrollTo({ top: 0 });
  } catch {
    if (!disposed && request === detailRequest) detailFailed.value = true;
  } finally {
    if (!disposed && request === detailRequest) detailLoading.value = false;
  }
}
async function loadOrders(preferredId = selectedId.value) {
  const request = ++listRequest;
  loading.value = true;
  loadFailed.value = false;
  ++detailRequest;
  detail.value = null;
  detailLoading.value = false;
  detailFailed.value = false;
  try {
    const response = await listTechnicianOrders({
      ...appliedFilters.value,
      status: status.value || undefined,
      pageNum: page.value,
      pageSize,
    });
    if (disposed || request !== listRequest) return;
    if (
      !Array.isArray(response.rows) ||
      !Number.isFinite(Number(response.total))
    )
      throw new Error("列表数据不完整");
    total.value = Number(response.total);
    if (page.value > 1 && !response.rows.length) {
      page.value = Math.max(1, Math.ceil(total.value / pageSize));
      return await loadOrders(preferredId);
    }
    orders.value = response.rows;
    const target =
      orders.value.find((order) => String(order.id) === String(preferredId)) ||
      orders.value[0];
    await loadDetail(target?.id ?? null);
  } catch {
    if (!disposed && request === listRequest) {
      loadFailed.value = true;
      orders.value = [];
      total.value = 0;
      selectedId.value = null;
    }
  } finally {
    if (!disposed && request === listRequest) loading.value = false;
  }
}
async function refreshAll() {
  if (!(await mayLeaveDraft())) return;
  resetDraft();
  await Promise.all([loadOrders(), loadCounts()]);
}
async function changeStatus(value) {
  if (status.value === value || !(await mayLeaveDraft())) return;
  status.value = value;
  page.value = 1;
  mobileDetail.value = false;
  resetDraft();
  await loadOrders(null);
}
async function selectOrder(order) {
  if (busy.value || loading.value) return;
  if (String(selectedId.value) !== String(order.id)) {
    if (!(await mayLeaveDraft())) return;
    await loadDetail(order.id);
  }
  mobileDetail.value = true;
}
async function search() {
  if (!(await mayLeaveDraft())) return;
  appliedFilters.value = { ...filters };
  page.value = 1;
  resetDraft();
  mobileDetail.value = false;
  await loadOrders(null);
}
async function resetSearch() {
  if (!(await mayLeaveDraft())) return;
  Object.assign(filters, { reportedItemName: "", orderNo: "", faultType: "" });
  appliedFilters.value = {};
  page.value = 1;
  resetDraft();
  mobileDetail.value = false;
  await loadOrders(null);
}
async function changePage(value) {
  if (!(await mayLeaveDraft())) return;
  page.value = value;
  resetDraft();
  mobileDetail.value = false;
  await loadOrders(null);
}
async function acceptOrder() {
  if (
    busy.value ||
    detailLoading.value ||
    detailFailed.value ||
    String(detail.value?.status) !== "1"
  )
    return;
  const id = detail.value.id;
  accepting.value = true;
  try {
    await proxy.$modal.confirm(
      `确认接下“${detail.value.reportedItemName || "该工单"}”？接单后进入处理中。`,
    );
  } catch {
    accepting.value = false;
    return;
  }
  try {
    await acceptTechnicianOrder(id);
    proxy.$modal.msgSuccess("接单成功，可以开始处理");
    status.value = "2";
    page.value = 1;
    appliedFilters.value = {};
    Object.assign(filters, {
      reportedItemName: "",
      orderNo: "",
      faultType: "",
    });
    await Promise.all([loadOrders(id), loadCounts()]);
    // 接单后定位刚接下的工单，即使它不在“处理中”的第一页。
    if (!loadFailed.value && String(selectedId.value) !== String(id))
      await loadDetail(id);
  } catch {
    /* 请求拦截器显示错误，不提前改变状态。 */
  } finally {
    accepting.value = false;
  }
}
async function submitResult() {
  if (
    busy.value ||
    detailLoading.value ||
    detailFailed.value ||
    String(detail.value?.status) !== "2"
  )
    return;
  const result = repairResult.value.trim();
  if (!result || result.length > 2000) {
    resultError.value = "请填写1至2000个字符的维修说明";
    return;
  }
  const id = detail.value.id;
  saving.value = true;
  try {
    await proxy.$modal.confirm(
      "确认提交本次维修结果？提交后将等待报修人验收。",
    );
  } catch {
    saving.value = false;
    return;
  }
  try {
    await submitRepairResult(id, {
      repairResult: result,
      attachments: attachmentPayload(repairPhotos.value, "1"),
    });
    proxy.$modal.msgSuccess("维修结果已提交，等待报修人确认");
    resetDraft();
    await Promise.all([loadOrders(id), loadCounts()]);
  } catch {
    /* 保留说明和已上传照片，方便重试。 */
  } finally {
    saving.value = false;
  }
}
function beforeUnload(event) {
  if (dirty.value || busy.value) {
    event.preventDefault();
    event.returnValue = "";
  }
}
onBeforeRouteLeave(() => mayLeaveDraft());
const homeRoute = useRoute();
const homePath = homeRoute.path;
function applyHomeFilters() {
  const query = homeRoute.query;
  if (query.homeStatus == null && query.orderNo == null) return;
  status.value = ["1", "2", "3", "4", ""].includes(query.homeStatus)
    ? query.homeStatus
    : "";
  filters.orderNo = typeof query.orderNo === "string" ? query.orderNo : "";
  appliedFilters.value = filters.orderNo ? { orderNo: filters.orderNo } : {};
  page.value = 1;
  selectedId.value = /^\d+$/.test(query.homeOrder || "")
    ? query.homeOrder
    : null;
}
watch(
  () => homeRoute.fullPath,
  async () => {
    if (homeRoute.path !== homePath || !(await mayLeaveDraft())) return;
    applyHomeFilters();
    resetDraft();
    await Promise.all([loadOrders(), loadCounts()]);
    mobileDetail.value = Boolean(homeRoute.query.homeOrder);
  },
);
onMounted(async () => {
  applyHomeFilters();
  window.addEventListener("beforeunload", beforeUnload);
  await refreshAll();
  mobileDetail.value = Boolean(homeRoute.query.homeOrder);
});
onBeforeUnmount(() => {
  disposed = true;
  ++listRequest;
  ++detailRequest;
  ++countsRequest;
  window.removeEventListener("beforeunload", beforeUnload);
});
</script>

<style scoped>
.technician-page {
  padding: 22px 24px 24px;
  min-height: calc(100vh - 84px);
  background:
    radial-gradient(
      1100px 380px at 100% -8%,
      color-mix(in srgb, var(--el-color-primary) 8%, transparent),
      transparent 62%
    ),
    var(--el-bg-color-page);
  color: var(--el-text-color-primary);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 50px;
  margin-bottom: 16px;
}

.page-heading {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.page-emblem {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  color: #fff;
  font-size: 22px;
  background: linear-gradient(
    145deg,
    var(--el-color-primary-light-3),
    var(--el-color-primary)
  );
  box-shadow: 0 10px 22px -12px var(--el-color-primary);
}

.page-heading-text {
  min-width: 0;
}

.page-heading h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: 0.2px;
}

.page-heading p {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12.5px;
  line-height: 1.2;
}

.refresh-button {
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  background: var(--el-bg-color);
}

.stage-board {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.stage-card {
  --tone: var(--el-color-primary);
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 74px;
  padding: 14px 16px;
  text-align: left;
  color: inherit;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.stage-card:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--tone) 32%, var(--el-border-color));
  box-shadow: 0 14px 30px -22px color-mix(in srgb, var(--tone) 60%, transparent);
}

.stage-card.active {
  background: var(--el-bg-color);
  background: linear-gradient(
    140deg,
    color-mix(in srgb, var(--tone) 9%, var(--el-bg-color)),
    var(--el-bg-color) 78%
  );
  border-color: color-mix(in srgb, var(--tone) 42%, var(--el-border-color));
  box-shadow: 0 14px 32px -24px color-mix(in srgb, var(--tone) 70%, transparent);
}

.stage-card:disabled {
  opacity: 0.65;
}

.stage-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  font-size: 18px;
  color: var(--tone);
  background: var(--el-fill-color-light);
  background: color-mix(in srgb, var(--tone) 12%, transparent);
  transition:
    background 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.stage-card.active .stage-icon {
  color: #fff;
  background: var(--tone);
  box-shadow: 0 8px 16px -9px var(--tone);
}

.stage-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.stage-label {
  color: var(--el-text-color-secondary);
  font-size: 12.5px;
  line-height: 1.3;
  white-space: nowrap;
}

.stage-count {
  color: var(--el-text-color-primary);
  font-size: 21px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.4px;
  font-variant-numeric: tabular-nums;
}

.stage-card.active .stage-label {
  color: color-mix(in srgb, var(--tone) 62%, var(--el-text-color-primary));
  font-weight: 600;
}

.stage-card.active .stage-count {
  color: var(--tone);
}

.tone-amber {
  --tone: #f59e0b;
}

.tone-blue {
  --tone: #3b82f6;
}

.tone-violet {
  --tone: #8b5cf6;
}

.tone-green {
  --tone: #10b981;
}

.tone-slate {
  --tone: #64748b;
}

.workbench {
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 18px;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 28px 64px -48px rgba(15, 23, 42, 0.4);
}

.task-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 18px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
}

.search-field {
  flex: 0 1 260px;
}

.order-field {
  flex: 0 1 200px;
}

.type-field {
  flex: 0 1 170px;
}

.task-search :deep(.el-input__wrapper),
.task-search :deep(.el-select__wrapper) {
  min-height: 38px;
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
  box-shadow: 0 0 0 1px transparent inset;
  transition:
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.task-search :deep(.el-input__wrapper:hover),
.task-search :deep(.el-select__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--el-border-color) inset;
}

.task-search :deep(.el-input__wrapper.is-focus),
.task-search :deep(.el-select__wrapper.is-focused) {
  background: var(--el-bg-color);
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.search-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.search-actions .el-button {
  height: 38px;
  padding: 0 18px;
  border-radius: 10px;
}

.workspace-columns {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  height: clamp(430px, calc(100vh - 348px), 840px);
  min-height: 0;
}

.task-list-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border-right: 1px solid var(--el-border-color-lighter);
  border-radius: 0;
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: normal;
}

.list-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  gap: 10px;
  padding: 16px 18px 10px;
}

.list-caption h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.list-total {
  flex-shrink: 0;
  padding: 2px 9px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 999px;
  background: var(--el-bg-color);
  color: var(--el-text-color-secondary);
  font-size: 11.5px;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
}

.task-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 2px 13px 12px;
  overflow-y: auto;
}

.task-list::-webkit-scrollbar,
.detail-scroll::-webkit-scrollbar {
  width: 6px;
}

.task-list::-webkit-scrollbar-thumb,
.detail-scroll::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--el-border-color);
}

.task-list::-webkit-scrollbar-track,
.detail-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.task-item {
  position: relative;
  flex-shrink: 0;
  width: 100%;
  padding: 12px 16px;
  overflow: hidden;
  text-align: left;
  color: inherit;
  background: var(--el-bg-color);
  border: 1px solid transparent;
  border-radius: 12px;
  box-shadow: 0 1px 1px rgba(15, 23, 42, 0.02);
  cursor: pointer;
  transition:
    transform 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background 0.18s ease;
}

.task-item:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: color-mix(
    in srgb,
    var(--el-color-primary) 34%,
    var(--el-border-color)
  );
  box-shadow: 0 10px 24px -20px rgba(15, 23, 42, 0.5);
}

.task-item.selected {
  border-color: color-mix(
    in srgb,
    var(--el-color-primary) 42%,
    var(--el-border-color)
  );
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--el-color-primary) 9%, var(--el-bg-color)),
    var(--el-bg-color) 82%
  );
  box-shadow: 0 12px 26px -22px var(--el-color-primary);
}

.task-item.selected::before {
  content: "";
  position: absolute;
  left: 0;
  top: 15px;
  bottom: 15px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--el-color-primary);
}

.task-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.task-code {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 11.5px;
  letter-spacing: 0.2px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.state-pill {
  --state: #64748b;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  color: color-mix(in srgb, var(--state) 76%, var(--el-text-color-primary));
  background: color-mix(in srgb, var(--state) 12%, transparent);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
}

.state-pill i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--state);
}

.state-pill-lg {
  padding: 3px 10px;
  font-size: 12px;
}

.state-0 {
  --state: #64748b;
}

.state-1 {
  --state: #f59e0b;
}

.state-2 {
  --state: #3b82f6;
}

.state-3 {
  --state: #8b5cf6;
}

.state-4 {
  --state: #10b981;
}

.state-6 {
  --state: #ef4444;
}

.task-title {
  display: block;
  margin: 7px 0 4px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-location {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.task-location .el-icon {
  flex-shrink: 0;
  font-size: 13px;
}

.task-location span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-item-bottom {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  min-width: 0;
}

.fault-chip,
.rework-chip {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 11px;
  line-height: 1.6;
}

.rework-chip {
  color: color-mix(
    in srgb,
    var(--el-color-danger) 76%,
    var(--el-text-color-primary)
  );
  background: color-mix(in srgb, var(--el-color-danger) 12%, transparent);
}

.task-item-bottom time {
  margin-left: auto;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.list-empty {
  display: grid;
  flex: 1;
  place-content: center;
  justify-items: center;
  gap: 10px;
  padding: 30px 16px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  text-align: center;
}

.list-empty .el-icon {
  color: var(--el-text-color-placeholder);
  font-size: 30px;
}

.list-empty p {
  margin: 0;
}

.list-error .el-icon {
  color: var(--el-color-warning);
}

.list-pagination {
  display: flex;
  justify-content: center;
  flex-shrink: 0;
  padding: 12px 12px;
  border-top: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-lighter);
  box-shadow: 0 -10px 18px -16px rgba(15, 23, 42, 0.5);
}

.task-detail-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--el-bg-color);
}

.detail-scroll {
  flex: 1;
  min-height: 0;
  padding: 24px 28px 8px;
  overflow-y: auto;
}

.detail-heading {
  min-width: 0;
}

.detail-topline {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.order-code {
  padding: 3px 9px;
  border-radius: 7px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 11.5px;
  letter-spacing: 0.2px;
  font-variant-numeric: tabular-nums;
}

.detail-heading h2 {
  margin: 14px 0 8px;
  font-size: 27px;
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.2px;
  overflow-wrap: anywhere;
}

.detail-location {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.6;
}

.detail-location .el-icon {
  flex-shrink: 0;
  margin-top: 3px;
}

.meta-grid {
  display: grid;
  grid-template-columns:
    minmax(0, 1fr) minmax(0, 1.15fr)
    minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 10px;
  margin-top: 20px;
}

.meta-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 11px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background: var(--el-fill-color-lighter);
}

.meta-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  border: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
  color: var(--el-color-primary);
  font-size: 15px;
}

.meta-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.meta-label {
  color: var(--el-text-color-secondary);
  font-size: 11px;
  line-height: 1.4;
}

.meta-value {
  overflow: hidden;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

a.meta-value {
  color: var(--el-color-primary);
}

.detail-section {
  padding: 18px 0;
  border-top: 1px solid var(--el-border-color-lighter);
}

:deep(.order-feedback) {
  margin: 16px 0 0;
  padding: 16px 18px;
  border: 1px solid
    color-mix(in srgb, var(--el-color-warning) 26%, var(--el-border-color));
  border-left: 3px solid var(--el-color-warning);
  border-radius: 14px;
  background: color-mix(
    in srgb,
    var(--el-color-warning) 7%,
    var(--el-bg-color)
  );
}

:deep(.order-feedback .feedback-heading .el-tag),
:deep(.order-feedback .feedback-empty) {
  display: none;
}

:deep(.order-feedback:not(:has(.feedback-photos)) .photo-label) {
  display: none;
}

:deep(.order-feedback .feedback-time) {
  margin-top: 6px;
}

:deep(.order-feedback .feedback-reason) {
  margin: 10px 0 0;
}

.detail-section:first-of-type {
  margin-top: 4px;
}

.section-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 10px;
}

.section-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: color-mix(
    in srgb,
    var(--el-color-primary) 10%,
    var(--el-bg-color)
  );
  color: var(--el-color-primary);
  font-size: 14px;
}

.section-heading h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
}

.description-text {
  margin: 0;
  color: var(--el-text-color-regular);
  font-size: 14px;
  line-height: 1.9;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.description-text + :deep(.photos) {
  margin-top: 12px;
}

.detail-section :deep(.photos .el-image) {
  width: 92px;
  height: 92px;
  border-radius: 10px;
}

.section-note {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.previous-result {
  padding: 16px;
  border-top: 0;
  border-radius: 12px;
  background: var(--el-fill-color-lighter);
}

.previous-result .section-icon {
  background: var(--el-bg-color);
}

.result-editor {
  margin: 16px 0 4px;
  padding: 18px;
  border: 1px solid
    color-mix(in srgb, var(--el-color-primary) 24%, var(--el-border-color));
  border-radius: 14px;
  background: var(--el-bg-color);
  background: linear-gradient(
    150deg,
    color-mix(in srgb, var(--el-color-primary) 8%, var(--el-bg-color)),
    var(--el-bg-color) 62%
  );
}

.editor-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.editor-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 16px;
  box-shadow: 0 8px 16px -10px var(--el-color-primary);
}

.editor-heading h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.result-editor :deep(.el-form-item) {
  margin-bottom: 16px;
}

.result-editor :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

.result-editor :deep(.el-form-item__label) {
  padding-bottom: 5px;
  color: var(--el-text-color-regular);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
}

.result-editor :deep(.el-textarea__inner) {
  border-radius: 10px;
  background: var(--el-bg-color);
}

.result-editor :deep(.upload-tip) {
  margin-top: 8px;
  font-size: 11.5px;
}

.time-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 16px 0 4px;
  padding: 13px 16px;
  border-radius: 12px;
  background: var(--el-fill-color-lighter);
}

.time-strip > div {
  position: relative;
  flex: 1;
  min-width: 128px;
  padding-left: 14px;
}

.time-strip > div::before {
  content: "";
  position: absolute;
  left: 0;
  top: 5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--el-color-primary);
  box-shadow: 0 0 0 3px
    color-mix(in srgb, var(--el-color-primary) 16%, transparent);
}

.time-strip dt {
  margin: 0 0 2px;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  line-height: 1.5;
}

.time-strip dd {
  margin: 0;
  color: var(--el-text-color-regular);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}

.order-remark {
  margin: 14px 0 4px;
  padding: 12px 14px;
  border: 1px solid
    color-mix(in srgb, var(--el-color-warning) 28%, var(--el-border-color));
  border-radius: 10px;
  background: color-mix(
    in srgb,
    var(--el-color-warning) 10%,
    var(--el-bg-color)
  );
}

.order-remark strong {
  display: block;
  margin-bottom: 3px;
  color: var(--el-color-warning);
  font-size: 12px;
}

.order-remark p {
  margin: 0;
  color: var(--el-text-color-regular);
  font-size: 12.5px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detail-actions {
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
  gap: 10px;
  padding: 14px 28px;
  border-top: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
}

.detail-actions .el-button {
  min-width: 128px;
  height: 40px;
  border-radius: 10px;
  font-weight: 500;
}

.state-block {
  display: grid;
  justify-items: center;
  gap: 9px;
  padding: 26px 20px;
  border-radius: 14px;
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-secondary);
  text-align: center;
  font-size: 13px;
}

.state-block .el-icon {
  color: var(--el-color-warning);
  font-size: 28px;
}

.state-block p {
  margin: 0;
}

.detail-state {
  margin: auto;
}

.detail-placeholder {
  display: grid;
  flex: 1;
  place-content: center;
  justify-items: center;
  gap: 14px;
  color: var(--el-text-color-secondary);
}

.placeholder-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border: 1px solid
    color-mix(in srgb, var(--el-color-primary) 22%, var(--el-border-color));
  border-radius: 20px;
  background: color-mix(
    in srgb,
    var(--el-color-primary) 10%,
    var(--el-bg-color)
  );
  color: var(--el-color-primary);
  font-size: 28px;
}

.detail-placeholder p {
  margin: 0;
  font-size: 13.5px;
}

.back-to-list {
  display: none;
}

button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
}

button:disabled {
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .stage-card,
  .task-item,
  .stage-icon {
    transition: none;
  }
}

@media (max-width: 1280px) {
  .workspace-columns {
    height: clamp(400px, calc(100vh - 360px), 820px);
    grid-template-columns: 350px minmax(0, 1fr);
  }
}

@media (max-width: 1080px) {
  .stage-board {
    gap: 10px;
  }

  .stage-card {
    gap: 10px;
    padding: 12px;
  }

  .stage-icon {
    width: 34px;
    height: 34px;
    font-size: 16px;
  }

  .stage-label {
    font-size: 11.5px;
  }

  .stage-count {
    font-size: 19px;
  }

  .workspace-columns {
    grid-template-columns: 320px minmax(0, 1fr);
  }

  .task-search {
    flex-wrap: wrap;
  }

  .search-field,
  .order-field,
  .type-field {
    flex: 1 1 170px;
  }

  .search-actions {
    margin-left: 0;
  }
}

@media (max-width: 900px) {
  .technician-page {
    padding: 16px;
  }

  .workbench {
    height: auto;
  }

  .stage-board {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .workspace-columns {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }

  .task-list-panel {
    border-right: 0;
  }

  .task-list {
    overflow: visible;
  }

  .task-detail-panel {
    display: none;
  }

  .mobile-detail .task-list-panel {
    display: none;
  }

  .mobile-detail .task-detail-panel {
    display: flex;
  }

  .detail-open .stage-board,
  .detail-open .task-search {
    display: none;
  }

  .detail-open .workbench {
    border-radius: 16px;
  }

  .detail-scroll {
    overflow: visible;
    padding: 20px;
  }

  .detail-actions {
    position: sticky;
    bottom: 0;
    z-index: 2;
  }

  .back-to-list {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    align-self: flex-start;
    margin: 14px 20px 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--el-color-primary);
    font-size: 13px;
    cursor: pointer;
  }

  .list-pagination {
    padding-bottom: 14px;
  }
}

@media (max-width: 620px) {
  .page-heading p {
    display: none;
  }

  .page-emblem {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    font-size: 20px;
  }

  .page-heading h1 {
    font-size: 21px;
  }

  .refresh-button {
    padding: 0 12px;
  }

  .stage-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stage-card:last-child {
    grid-column: 1 / -1;
  }

  .task-search {
    padding: 12px;
  }

  .search-field,
  .order-field,
  .type-field {
    flex: 1 1 100%;
  }

  .search-actions {
    width: 100%;
  }

  .search-actions .el-button {
    flex: 1;
  }

  .task-detail-panel {
    padding: 0;
  }

  .detail-scroll {
    padding: 16px;
  }

  .detail-heading h2 {
    font-size: 23px;
  }

  .meta-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .detail-actions {
    padding: 12px 16px;
  }

  .detail-actions .el-button {
    flex: 1;
    min-width: 0;
  }

  .result-editor {
    padding: 14px;
  }
}
</style>
