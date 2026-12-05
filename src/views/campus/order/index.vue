<template>
  <div class="app-container order-page">
    <el-form :model="filters" class="filters" @submit.prevent="search">
      <el-form-item label="工单编号">
        <el-input
          v-model.trim="filters.orderNo"
          clearable
          placeholder="输入完整编号"
        />
      </el-form-item>
      <el-form-item label="报修对象">
        <el-input
          v-model.trim="filters.reportedItemName"
          clearable
          placeholder="输入对象名称"
        />
      </el-form-item>
      <el-form-item label="故障分类">
        <el-select v-model="filters.faultType" clearable placeholder="全部分类">
          <el-option
            v-for="item in repair_fault_typ"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <div class="form-actions">
        <el-button type="primary" icon="Search" native-type="submit"
          >搜索</el-button
        >
        <el-button icon="Refresh" @click="reset">重置</el-button>
      </div>
    </el-form>

    <div class="toolbar">
      <div class="status-filters" role="group" aria-label="工单状态">
        <el-button
          v-for="item in statusOptions"
          :key="item.value"
          :type="status === item.value ? 'primary' : 'default'"
          :aria-pressed="status === item.value"
          round
          @click="selectStatus(item.value)"
        >
          {{ item.label }}
        </el-button>
      </div>
      <el-button
        v-hasPermi="['campus:order:export']"
        type="warning"
        plain
        icon="Download"
        @click="exportOrders"
        >导出</el-button
      >
    </div>

    <section v-loading="loading" class="results" aria-label="工单列表">
      <el-result v-if="loadFailed" icon="warning" title="工单加载失败">
        <template #extra
          ><el-button @click="loadOrders">重新加载</el-button></template
        >
      </el-result>
      <div v-else-if="orders.length" class="order-grid">
        <article v-for="order in orders" :key="order.id" class="order-card">
          <header>
            <span class="order-number">{{
              order.orderNo || "工单 #" + order.id
            }}</span>
            <div class="order-tags">
            <el-tag :type="statusTag(order.status)" size="small">{{
              statusLabel(order.status)
            }}</el-tag>
            <el-tag v-if="isRework(order)" type="danger" size="small">
              {{ reworkLabel(order) }}
            </el-tag>
            </div>
          </header>
          <h3>{{ order.reportedItemName || "未填写报修对象" }}</h3>
          <dl>
            <dt>故障分类</dt>
            <dd>{{ faultLabel(order.faultType) }}</dd>
            <dt>报修位置</dt>
            <dd>{{ location(order) }}</dd>
            <dt>提交时间</dt>
            <dd>{{ order.createTime || "—" }}</dd>
          </dl>
          <p v-if="isRework(order)" class="rework-hint">报修人反馈未修好，请查看详情中的反馈内容。</p>
          <footer>
            <el-button
              v-hasPermi="['campus:order:query']"
              type="primary"
              link
              @click="showDetail(order.id)"
              >查看详情</el-button
            >
            <el-button
              v-if="String(order.status) === '0'"
              v-hasPermi="['campus:order:edit']"
              type="success"
              link
              :disabled="dispatching"
              @click="openDispatch(order)"
              >派单</el-button
            >
            <el-button
              v-if="canReassign(order)"
              v-hasPermi="['campus:order:edit']"
              type="warning"
              link
              :disabled="dispatching"
              @click="openDispatch(order, true)"
              >修改维修人员</el-button
            >
            <el-button
              v-if="String(order.status) === '0'"
              v-hasPermi="['campus:order:edit']"
              type="danger"
              link
              :disabled="rejecting"
              @click="rejectOrder(order)"
              >驳回</el-button
            >
          </footer>
        </article>
      </div>
      <el-empty v-else-if="!loading" description="暂无符合条件的工单" />
    </section>
    <pagination
      v-show="total > 0"
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
      :page-sizes="[9, 18, 36]"
      @pagination="loadOrders"
    />

    <el-dialog
      v-model="rejectOpen"
      title="驳回工单"
      width="min(460px, 94vw)"
      :close-on-click-modal="!rejecting"
      :close-on-press-escape="!rejecting"
      :show-close="!rejecting"
      append-to-body
    >
      <el-form label-width="85px" @submit.prevent="submitReject">
        <el-form-item label="工单编号">
          {{ rejectTarget?.orderNo || rejectTarget?.id }}
        </el-form-item>
        <el-form-item label="驳回理由" required>
          <el-input
            v-model="rejectReason"
            type="textarea"
            :rows="4"
            :maxlength="500"
            show-word-limit
            placeholder="请说明驳回原因，方便报修人了解并修改"
            :disabled="rejecting"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="rejecting" @click="rejectOpen = false">
          取消
        </el-button>
        <el-button
          type="danger"
          :loading="rejecting"
          :disabled="!rejectReason.trim()"
          @click="submitReject"
        >
          确认驳回
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="dispatchOpen"
      :title="isReassign ? '修改维修人员' : '派单'"
      width="min(460px, 94vw)"
      :close-on-click-modal="!dispatching"
      :close-on-press-escape="!dispatching"
      :show-close="!dispatching"
      append-to-body
    >
      <el-form label-width="85px" @submit.prevent="submitDispatch">
        <el-form-item label="工单编号">
          {{ dispatchTarget?.orderNo || dispatchTarget?.id }}
        </el-form-item>
        <el-form-item v-if="isReassign" label="当前人员">
          {{
            dispatchTarget?.assigneeName ||
            "人员 #" + dispatchTarget?.assigneeId
          }}
        </el-form-item>
        <el-form-item label="维修人员" required>
          <el-select
            v-model="assigneeId"
            filterable
            clearable
            placeholder="请选择维修人员"
            :loading="techniciansLoading"
            :disabled="dispatching || techniciansLoading || techniciansFailed"
            style="width: 100%"
          >
            <el-option
              v-for="person in technicians"
              :key="person.userId"
              :label="person.nickName || person.userName"
              :value="String(person.userId)"
              :disabled="
                isReassign &&
                String(person.userId) === String(dispatchTarget?.assigneeId)
              "
            />
          </el-select>
        </el-form-item>
        <el-alert
          v-if="isReassign"
          title="改派后由新的维修人员接单处理。"
          type="info"
          :closable="false"
          show-icon
        />
        <el-alert v-if="techniciansFailed" type="error" :closable="false">
          维修人员加载失败
          <el-button link type="primary" @click="loadTechnicians"
            >重试</el-button
          >
        </el-alert>
        <el-alert
          v-else-if="!techniciansLoading && !technicians.length"
          title="暂无可派单的维修人员"
          type="info"
          :closable="false"
        />
      </el-form>
      <template #footer>
        <el-button :disabled="dispatching" @click="dispatchOpen = false"
          >取消</el-button
        >
        <el-button
          type="primary"
          :loading="dispatching"
          :disabled="!canSubmitDispatch"
          @click="submitDispatch"
          >{{ isReassign ? "确认改派" : "确认派单" }}</el-button
        >
      </template>
    </el-dialog>

    <el-dialog
      v-model="detailOpen"
      width="min(960px, 94vw)"
      top="6vh"
      class="order-detail-dialog"
      @opened="detailBody?.scrollTo(0, 0)"
      append-to-body
    >
      <template #header>
        <div class="detail-dialog-title">工单详情</div>
      </template>
      <div ref="detailBody" v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <header class="detail-summary">
            <div>
              <div class="detail-number">
                {{ detail.orderNo || "工单 #" + detail.id }}
              </div>
              <h2>{{ detail.reportedItemName || "未填写报修对象" }}</h2>
              <p class="detail-address">{{ location(detail) }}</p>
            </div>
            <div class="order-tags">
            <el-tag :type="statusTag(detail.status)" effect="light" round>
              {{ statusLabel(detail.status) }}
            </el-tag>
            <el-tag v-if="isRework(detail)" type="danger" round>
              {{ reworkLabel(detail) }}
            </el-tag>
            </div>
          </header>

          <div class="detail-layout">
            <main class="detail-main">
              <section class="detail-section" aria-label="报修信息">
                <div class="section-heading">
                  <h3>报修信息</h3>
                  <span class="fault-label">{{
                    faultLabel(detail.faultType)
                  }}</span>
                </div>
                <p class="fault-description">
                  {{ detail.description || "暂无故障描述" }}
                </p>

                <h4>原始报修照片</h4>
                <div v-if="reportImages.length" class="detail-images">
                  <el-image
                    v-for="(image, index) in reportImages"
                    :key="index"
                    :src="image"
                    alt="报修照片"
                    fit="cover"
                    :preview-src-list="reportImages"
                    :initial-index="index"
                    preview-teleported
                  >
                    <template #error
                      ><span class="image-error">图片加载失败</span></template
                    >
                  </el-image>
                </div>
                <div v-else class="photos-empty">暂无报修照片</div>
              </section>

              <RepairOrderFeedback :order="detail" :time-label="formatOrderTime(detail.feedbackTime)" />

              <section
                v-if="hasDispatch"
                class="detail-section repair-section"
                aria-label="维修结果"
              >
                <div class="section-heading"><h3>最近一次维修结果</h3></div>
                <p v-if="isRework(detail)" class="repair-pending">以下为上次提交的维修记录，本次返修结果尚未提交。</p>
                <p v-if="detail.repairResult" class="repair-result">
                  {{ detail.repairResult }}
                </p>
                <p v-else class="repair-pending">
                  {{
                    String(detail.status) === "1"
                      ? "等待维修人员接单"
                      : "暂未提交维修结果"
                  }}
                </p>
                <template v-if="repairImages.length">
                  <h4>最近一次维修照片</h4>
                  <div class="detail-images">
                    <el-image
                      v-for="(image, index) in repairImages"
                      :key="index"
                      :src="image"
                      alt="维修照片"
                      fit="cover"
                      :preview-src-list="repairImages"
                      :initial-index="index"
                      preview-teleported
                    >
                      <template #error
                        ><span class="image-error">图片加载失败</span></template
                      >
                    </el-image>
                  </div>
                </template>
              </section>

              <section
                v-if="detail.remark || String(detail.status) === '6'"
                class="detail-note"
                :class="{
                  'detail-note--rejected': String(detail.status) === '6',
                }"
                :aria-label="
                  String(detail.status) === '6' ? '驳回原因' : '备注'
                "
              >
                <h4>
                  {{ String(detail.status) === "6" ? "驳回原因" : "备注" }}
                </h4>
                <p>{{ detail.remark || "未填写驳回原因" }}</p>
              </section>
            </main>

            <aside class="detail-sidebar">
              <section class="sidebar-section" aria-label="报修人信息">
                <h3>报修人信息</h3>
                <dl class="sidebar-fields">
                  <div>
                    <dt>报修人</dt>
                    <dd>
                      {{
                        detail.reporterName ||
                        (detail.reporterId != null
                          ? "用户 #" + detail.reporterId
                          : "—")
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>联系电话</dt>
                    <dd>{{ detail.contactPhone || "—" }}</dd>
                  </div>
                </dl>
              </section>
              <section class="sidebar-section" aria-label="工单信息">
                <h3>工单信息</h3>
                <dl class="sidebar-fields">
                  <div>
                    <dt>提交时间</dt>
                    <dd>{{ formatOrderTime(detail.createTime) }}</dd>
                  </div>
                  <div v-if="detail.areaName || detail.areaId != null">
                    <dt>所属区域</dt>
                    <dd>{{ detail.areaName || detail.areaId }}</dd>
                  </div>
                  <div v-if="detail.deviceName || detail.deviceId != null">
                    <dt>{{ detail.deviceName ? "关联设备" : "设备" }}</dt>
                    <dd>{{ detail.deviceName || detail.deviceId }}</dd>
                  </div>
                </dl>
              </section>
              <section
                v-if="hasDispatch"
                class="sidebar-section"
                aria-label="维修进度"
              >
                <h3>维修进度</h3>
                <dl class="sidebar-fields technician-field">
                  <div>
                    <dt>维修人员</dt>
                    <dd>
                      {{
                        detail.assigneeName ||
                        (detail.assigneeId != null
                          ? "人员 #" + detail.assigneeId
                          : "—")
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>维修电话</dt>
                    <dd>{{ detail.phoneNumber || "—" }}</dd>
                  </div>
                </dl>
                <ol v-if="repairTimes.length" class="repair-timeline">
                  <li v-for="[label, value] in repairTimes" :key="label">
                    <span>{{ label }}</span
                    ><time>{{ formatOrderTime(value) }}</time>
                  </li>
                </ol>
              </section>
            </aside>
          </div>
        </template>
      </div>
      <template #footer
        ><el-button @click="detailOpen = false">关闭</el-button></template
      >
    </el-dialog>
  </div>
</template>

<script setup name="Order">
import RepairOrderFeedback from "@/components/RepairOrderFeedback/index.vue";
import { isRework, reworkLabel } from "@/utils/repairOrder";
import {
  listOrder,
  getOrder,
  rejectOrder as rejectRepairOrder,
  listTechnicians,
  dispatchOrder,
  reassignOrder,
} from "@/api/campus/order";

const { proxy } = getCurrentInstance();
const { repair_order_status, repair_fault_typ } = useDict(
  "repair_order_status",
  "repair_fault_typ",
);
const statusOptions = computed(() => [
  { label: "全部", value: "" },
  ...repair_order_status.value,
]);
const filters = reactive({ orderNo: "", reportedItemName: "", faultType: "" });
const appliedFilters = ref({});
const status = ref("");
const page = ref(1);
const limit = ref(9);
const total = ref(0);
const orders = ref([]);
const loading = ref(false);
const loadFailed = ref(false);
const rejecting = ref(false);
const rejectOpen = ref(false);
const rejectTarget = ref(null);
const rejectReason = ref("");
const dispatchOpen = ref(false);
const dispatching = ref(false);
const dispatchTarget = ref(null);
const isReassign = ref(false);
const assigneeId = ref(null);
const technicians = ref([]);
const techniciansLoading = ref(false);
const techniciansFailed = ref(false);
const detail = ref(null);
const detailOpen = ref(false);
const detailLoading = ref(false);
const detailBody = ref(null);
let listRequest = 0;
let detailRequest = 0;
let techniciansRequest = 0;

function statusLabel(value) {
  return (
    repair_order_status.value.find((item) => item.value === String(value))
      ?.label ||
    value ||
    "—"
  );
}

function statusTag(value) {
  return (
    {
      0: "warning",
      1: "primary",
      2: "primary",
      3: "warning",
      4: "success",
      6: "danger",
    }[value] || "info"
  );
}

function faultLabel(value) {
  return (
    repair_fault_typ.value.find((item) => item.value === value)?.label ||
    value ||
    "—"
  );
}

function location(order) {
  return (
    [order.floorNo != null ? order.floorNo + " 楼" : "", order.locationDetail]
      .filter(Boolean)
      .join(" · ") || "—"
  );
}

const orderTimeFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatOrderTime(value) {
  if (value == null || value === "") return "—";
  // 无时区的数据库时间按原文展示，带时区的 ISO 时间转为北京时间。
  if (typeof value === "string") {
    const localTime = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (localTime && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
      return localTime[1] + " " + localTime[2];
    }
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : orderTimeFormatter.format(date);
}

const hasDispatch = computed(() => {
  const order = detail.value;
  if (!order || String(order.status) === "0") return false;
  return Boolean(
    order.dispatchTime ||
    order.assigneeId != null ||
    ["1", "2", "3", "4"].includes(String(order.status)),
  );
});

const repairTimes = computed(() => {
  const order = detail.value;
  if (!order) return [];
  return [
    ["派单时间", order.dispatchTime],
    ["接单时间", order.acceptTime],
    ["维修提交时间", order.repairFinishTime],
    ["确认完成时间", order.completedTime],
  ].filter(([, value]) => value);
});

// 详情接口直接返回已按顺序排列的图片地址数组。
function imagesFor(field) {
  const images = detail.value?.[field];
  if (!Array.isArray(images)) return [];
  return images.filter(
    (url) => typeof url === "string" && /^https?:\/\//i.test(url),
  );
}

const reportImages = computed(() => imagesFor("reportImages"));
const repairImages = computed(() => imagesFor("repairImages"));

function query() {
  return { ...appliedFilters.value, status: status.value || undefined };
}

async function loadOrders() {
  const request = ++listRequest;
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await listOrder({
      ...query(),
      pageNum: page.value,
      pageSize: limit.value,
    });
    if (request !== listRequest) return;
    total.value = res.total;
    const lastPage = Math.max(1, Math.ceil(res.total / limit.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      return loadOrders();
    }
    orders.value = res.rows;
  } catch {
    if (request === listRequest) {
      loadFailed.value = true;
      orders.value = [];
      total.value = 0;
    }
  } finally {
    if (request === listRequest) loading.value = false;
  }
}

function search() {
  appliedFilters.value = { ...filters };
  page.value = 1;
  loadOrders();
}

function reset() {
  Object.assign(filters, { orderNo: "", reportedItemName: "", faultType: "" });
  status.value = "";
  search();
}

function selectStatus(value) {
  status.value = value;
  page.value = 1;
  loadOrders();
}

function exportOrders() {
  proxy.download(
    "campus/order/export",
    query(),
    "报修工单_" + Date.now() + ".xlsx",
  );
}

async function showDetail(id) {
  const request = ++detailRequest;
  detail.value = null;
  detailOpen.value = true;
  detailLoading.value = true;
  try {
    const res = await getOrder(id);
    if (request !== detailRequest) return;
    if (!res.data) {
      proxy.$modal.msgWarning("该工单已不存在");
      detailOpen.value = false;
      return;
    }
    detail.value = res.data;
  } catch {
    if (request === detailRequest) detailOpen.value = false;
  } finally {
    if (request === detailRequest) detailLoading.value = false;
  }
}

function canReassign(order) {
  return order.assigneeId != null && ["1", "2"].includes(String(order.status));
}

const canSubmitDispatch = computed(() => {
  return (
    !dispatching.value &&
    !techniciansLoading.value &&
    !techniciansFailed.value &&
    assigneeId.value != null &&
    technicians.value.some(
      (person) => String(person.userId) === String(assigneeId.value),
    ) &&
    (!isReassign.value ||
      String(assigneeId.value) !== String(dispatchTarget.value?.assigneeId))
  );
});

function openDispatch(order, reassign = false) {
  if (dispatching.value) return;
  if (reassign ? !canReassign(order) : String(order.status) !== "0") return;
  dispatchTarget.value = order;
  isReassign.value = reassign;
  assigneeId.value = null;
  dispatchOpen.value = true;
  loadTechnicians();
}

async function loadTechnicians() {
  const request = ++techniciansRequest;
  techniciansLoading.value = true;
  techniciansFailed.value = false;
  technicians.value = [];
  try {
    const res = await listTechnicians();
    if (request !== techniciansRequest) return;
    technicians.value = res.data || [];
  } catch {
    if (request === techniciansRequest) techniciansFailed.value = true;
  } finally {
    if (request === techniciansRequest) techniciansLoading.value = false;
  }
}

async function submitDispatch() {
  if (
    dispatching.value ||
    techniciansLoading.value ||
    techniciansFailed.value ||
    !dispatchTarget.value
  )
    return;
  if (!canSubmitDispatch.value) {
    proxy.$modal.msgWarning(
      isReassign.value ? "请选择不同的维修人员" : "请选择维修人员",
    );
    return;
  }
  dispatching.value = true;
  try {
    const person = technicians.value.find(
      (item) => String(item.userId) === String(assigneeId.value),
    );
    const submit = isReassign.value ? reassignOrder : dispatchOrder;
    await submit(dispatchTarget.value.id, person.userId);
    proxy.$modal.msgSuccess(
      isReassign.value
        ? "改派成功，等待新的维修人员接单"
        : "派单成功，等待维修人员接单",
    );
    dispatchOpen.value = false;
    await loadOrders();
  } catch {
    // 请求失败时保留选择，错误由统一拦截器提示。
  } finally {
    dispatching.value = false;
  }
}

function rejectOrder(order) {
  if (rejecting.value || String(order.status) !== "0") return;
  rejectTarget.value = order;
  rejectReason.value = "";
  rejectOpen.value = true;
}

async function submitReject() {
  if (rejecting.value || !rejectOpen.value || !rejectTarget.value) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    proxy.$modal.msgWarning("请填写驳回理由");
    return;
  }
  if (reason.length > 500) {
    proxy.$modal.msgWarning("驳回理由不能超过500字");
    return;
  }
  rejecting.value = true;
  try {
    await rejectRepairOrder(rejectTarget.value.id, reason);
    proxy.$modal.msgSuccess("工单已驳回");
    rejectOpen.value = false;
    await loadOrders();
  } catch {
    // 请求失败时保留理由，方便修改后重试。
  } finally {
    rejecting.value = false;
  }
}

loadOrders();
</script>

<style scoped>
.order-page {
  color: var(--el-text-color-primary);
}
.filters,
.toolbar,
.status-filters,
.form-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.filters {
  column-gap: 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.filters .el-form-item {
  margin: 0;
}
.filters .el-input,
.filters .el-select {
  width: 175px;
}
.toolbar {
  justify-content: space-between;
  margin: 18px 0;
}
.status-filters {
  gap: 6px;
}
.status-filters .el-button,
.form-actions .el-button {
  margin-left: 0;
}
.results {
  min-height: 180px;
  container-type: inline-size;
}
.order-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.order-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 16px 18px 10px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color);
}
.order-card header,
.order-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.order-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
.rework-hint {
  margin: 0 0 14px;
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.7;
}
.order-number {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.order-card h3 {
  margin: 12px 0;
  font-size: 17px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.order-card dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px 14px;
  font-size: 14px;
  margin: 0 0 16px;
}
.order-card dt {
  color: var(--el-text-color-secondary);
}
.order-card dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.order-card footer {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--el-border-color-lighter);
  justify-content: flex-end;
}
.detail-body {
  min-height: 120px;
  max-height: 69vh;
  overflow-y: auto;
  color: var(--el-text-color-primary);
  padding-right: 4px;
}
.detail-dialog-title {
  color: var(--el-text-color-secondary);
  font-size: 14px;
  line-height: 24px;
}
.detail-summary {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 2px 8px 22px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.detail-summary > div {
  min-width: 0;
}
.detail-summary .el-tag {
  flex-shrink: 0;
  margin-top: 21px;
}
.detail-number {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  letter-spacing: 0.4px;
  overflow-wrap: anywhere;
}
.detail-summary h2 {
  margin: 8px 0;
  font-size: 24px;
  line-height: 1.4;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.detail-address {
  margin: 0;
  color: var(--el-text-color-regular);
  font-size: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  align-items: start;
}
.detail-main {
  min-width: 0;
  padding: 24px 28px 8px 8px;
}
.detail-section + .detail-section {
  border-top: 1px solid var(--el-border-color-lighter);
  margin-top: 24px;
  padding-top: 24px;
}
.section-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}
.section-heading h3,
.sidebar-section h3 {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
}
.fault-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.fault-description,
.repair-result {
  margin: 0;
  line-height: 1.85;
  font-size: 14px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.detail-main h4 {
  margin: 20px 0 10px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  font-weight: 500;
}
.detail-images {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.detail-images .el-image {
  width: 128px;
  height: 100px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: pointer;
}
.image-error,
.photos-empty {
  display: grid;
  place-items: center;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.image-error {
  height: 100%;
}
.photos-empty {
  min-height: 66px;
  border: 1px dashed var(--el-border-color);
  border-radius: 6px;
}
.repair-pending {
  margin: 0;
  padding: 12px 14px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.detail-note {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.detail-note h4 {
  margin-top: 0;
}
.detail-note p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.detail-note--rejected {
  padding: 14px 16px;
  border-top: 0;
  border-left: 3px solid var(--el-color-danger);
  border-radius: 6px;
  background: var(--el-color-danger-light-9);
}
.detail-note--rejected h4,
.detail-note--rejected p {
  color: var(--el-color-danger);
}
.detail-sidebar {
  min-width: 0;
  margin: 20px 0 8px;
  padding: 18px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
}
.sidebar-section + .sidebar-section {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--el-border-color);
}
.sidebar-fields {
  margin: 14px 0 0;
}
.sidebar-fields > div {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 8px;
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.65;
}
.sidebar-fields dt {
  color: var(--el-text-color-secondary);
}
.sidebar-fields dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.technician-field {
  margin-bottom: 18px;
}
.repair-timeline {
  margin: 0;
  padding: 0;
  list-style: none;
}
.repair-timeline li {
  position: relative;
  margin-left: 4px;
  padding: 0 0 18px 18px;
  border-left: 1px solid var(--el-border-color);
  font-size: 13px;
}
.repair-timeline li:last-child {
  border-left-color: transparent;
  padding-bottom: 0;
}
.repair-timeline li::before {
  content: "";
  position: absolute;
  left: -4px;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
}
.repair-timeline time {
  display: block;
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
@media (max-width: 760px) {
  .detail-layout {
    grid-template-columns: 1fr;
  }
  .detail-main {
    padding-right: 8px;
  }
  .detail-sidebar {
    margin-top: 16px;
  }
  .detail-summary h2 {
    font-size: 21px;
  }
}
@container (max-width: 820px) {
  .order-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@container (max-width: 540px) {
  .order-grid {
    grid-template-columns: 1fr;
  }
}
</style>
