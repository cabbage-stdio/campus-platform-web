<template>
  <div class="my-order-page">
    <header class="page-heading">
      <div class="heading-main">
        <div class="heading-icon">
          <el-icon><Tickets /></el-icon>
        </div>
        <div>
          <h1>我的工单</h1>
          <span class="heading-description"
            >提交报修后，可在这里查看处理进度；维修完成后，请及时确认</span
          >
        </div>
      </div>
      <div class="heading-actions">
        <el-button :icon="Refresh" :loading="loading" @click="loadOrders"
          >刷新</el-button
        >
        <el-button type="primary" :icon="Plus" @click="openCreate()"
          >我要报修</el-button
        >
      </div>
    </header>

    <section class="orders-panel" aria-label="我的报修记录">
      <nav class="status-tabs" aria-label="工单状态筛选">
        <button
          v-for="item in tabs"
          :key="item.value"
          type="button"
          :class="{
            active: status === item.value,
            'has-pending': item.value === '3' && pendingCount > 0,
          }"
          :aria-pressed="status === item.value"
          :aria-label="
            item.value === '3' && pendingCount > 0
              ? `待确认，${pendingCount}张工单等待确认`
              : item.label
          "
          @click="selectStatus(item.value)"
        >
          {{ item.label }}
          <span
            v-if="item.value === '3' && pendingCount > 0"
            class="pending-count"
            aria-hidden="true"
          >
            {{ pendingCount > 99 ? "99+" : pendingCount }}
          </span>
        </button>
      </nav>

      <el-form
        :model="filters"
        class="search-form"
        label-position="top"
        @submit.prevent="search"
      >
        <el-form-item label="工单编号">
          <el-input
            v-model.trim="filters.orderNo"
            clearable
            placeholder="输入完整工单编号"
          />
        </el-form-item>
        <el-form-item label="报修对象">
          <el-input
            v-model.trim="filters.reportedItemName"
            clearable
            placeholder="例如：宿舍空调、教室灯具"
          />
        </el-form-item>
        <el-form-item label="提交日期" class="date-filter">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            range-separator="至"
          />
        </el-form-item>
        <div class="search-actions">
          <el-button type="primary" :icon="Search" native-type="submit"
            >查询</el-button
          >
          <el-button @click="resetSearch">重置</el-button>
        </div>
      </el-form>

      <div class="records-heading">
        <h2>
          报修记录 <span v-if="!loadFailed">{{ total }}</span>
        </h2>
        <p>仅展示你提交的工单</p>
      </div>
      <div v-loading="loading" class="records-body">
        <el-result
          v-if="loadFailed"
          icon="warning"
          title="暂时无法获取工单"
          sub-title="请稍后重试"
        >
          <template #extra
            ><el-button :icon="Refresh" @click="loadOrders"
              >重新加载</el-button
            ></template
          >
        </el-result>
        <div v-else-if="orders.length" class="order-grid">
          <article
            v-for="order in orders"
            :key="order.id"
            class="repair-card"
            :class="{ 'awaiting-confirm': canConfirm(order) }"
          >
            <div class="card-top">
              <span class="order-number">{{
                order.orderNo || `工单 #${order.id}`
              }}</span>
              <div class="order-tags">
              <el-tag
                :type="stateOf(order).color"
                effect="light"
                size="small"
                >{{ stateOf(order).label }}</el-tag
              >
              <el-tag v-if="isRework(order)" type="danger" size="small">
                {{ reworkLabel(order) }}
              </el-tag>
              </div>
            </div>
            <div class="card-title-row">
              <div class="item-icon">
                <el-icon><Tools /></el-icon>
              </div>
              <div>
                <button
                  type="button"
                  class="title-link"
                  @click="showDetail(order.id)"
                >
                  {{ order.reportedItemName || "报修工单" }}
                </button>
                <p class="fault-type">{{ faultLabel(order.faultType) }}</p>
              </div>
            </div>
            <p class="card-description">
              {{ order.description || "点击详情查看本次报修" }}
            </p>
            <div class="card-meta">
              <el-icon><Location /></el-icon
              ><span>{{ orderLocation(order) }}</span>
            </div>
            <div class="card-meta">
              <el-icon><Clock /></el-icon
              ><span>{{ orderTime(order.createTime) }} 提交</span>
            </div>
            <div v-if="order.assigneeName" class="assigned-person">
              <el-icon><User /></el-icon><span class="muted">维修人员</span
              ><span>{{ order.assigneeName }}</span>
            </div>
            <div v-if="String(order.status) === '6'" class="card-rejection">
              <strong>驳回原因</strong>
              <p>{{ order.remark || "请查看工单详情了解具体原因" }}</p>
            </div>
            <template v-else-if="stateOf(order).step >= 0">
              <ol class="mini-progress" :aria-label="stateOf(order).hint">
                <li
                  v-for="(label, index) in steps"
                  :key="label"
                  :class="{
                    done: index <= stateOf(order).step,
                    current: index === stateOf(order).step,
                  }"
                >
                  <i></i><span>{{ label }}</span>
                </li>
              </ol>
              <p v-if="canConfirm(order)" class="confirm-hint">
                <el-icon><Bell /></el-icon>维修已提交，等你确认
              </p>
              <p v-else-if="isRework(order)" class="rework-hint">
                {{ stateOf(order).hint }}
              </p>
            </template>
            <p v-else class="closed-hint">
              本次报修已取消，如仍需维修可重新报修。
            </p>
            <footer class="card-actions">
              <el-button
                v-if="canEdit(order)"
                link
                type="primary"
                :disabled="actionBusy || createBusy"
                @click="openEdit(order)"
                >修改</el-button
              >
              <el-button
                v-if="canCancel(order)"
                link
                :disabled="actionBusy"
                @click="runAction(order, 'cancel')"
                >取消报修</el-button
              >
              <el-button
                v-if="canConfirm(order)"
                link
                :disabled="actionBusy"
                @click="openFeedback(order)"
                >未修好</el-button
              >
              <el-button
                v-if="['5', '6'].includes(String(order.status))"
                link
                @click="openCreate(order)"
                >重新报修</el-button
              >
              <div class="action-spacer"></div>
              <el-button link type="primary" @click="showDetail(order.id)"
                >查看详情<el-icon class="next-icon"><ArrowRight /></el-icon
              ></el-button>
              <el-button
                v-if="canConfirm(order)"
                type="primary"
                size="small"
                :loading="actionBusy && actionTarget === order.id"
                :disabled="actionBusy"
                @click="runAction(order, 'confirm')"
                >确认完成</el-button
              >
            </footer>
          </article>
        </div>
        <el-empty
          v-else-if="!loading"
          :description="hasFilters ? '没有符合条件的工单' : '还没有报修记录'"
          :image-size="120"
        >
          <el-button v-if="hasFilters" @click="resetSearch"
            >查看全部工单</el-button
          >
          <el-button v-else type="primary" :icon="Plus" @click="openCreate()"
            >提交第一张工单</el-button
          >
        </el-empty>
      </div>
      <div v-if="total > 0" class="page-footer">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="limit"
          :total="total"
          :page-sizes="[9, 18, 36]"
          layout="total, sizes, prev, pager, next"
          background
          @change="loadOrders"
        />
      </div>
    </section>

    <el-drawer
      v-model="createOpen"
      :title="isEditing ? '修改报修' : '提交报修'"
      size="min(650px, 100vw)"
      :before-close="closeCreate"
      :close-on-click-modal="false"
      :close-on-press-escape="!createBusy"
      append-to-body
    >
      <div v-loading="editLoading" class="report-editor">
        <el-result
          v-if="editFailed"
          icon="warning"
          title="工单加载失败"
          sub-title="请重新加载后再修改"
        >
          <template #extra>
            <el-button @click="openEdit(editSource)">重新加载</el-button>
          </template>
        </el-result>
        <template v-else-if="!editLoading">
          <div class="drawer-intro">
            <h2>{{ isEditing ? '补充或修改报修信息' : '哪里需要维修？' }}</h2>
            <p>{{ isEditing
              ? '维修人员接单前，可以修改故障描述、位置和联系方式。'
              : '描述清楚故障和位置，可以帮助维修人员更快处理。' }}</p>
            <p v-if="isEditing" class="editing-order">{{ editSource?.orderNo }}</p>
          </div>
          <el-form
            ref="createForm"
            :model="form"
            :rules="rules"
            label-position="top"
            :disabled="creating"
            @submit.prevent="submitCreate"
          >
            <div class="form-section">
              <h3><span>01</span>故障信息</h3>
              <el-form-item label="报修对象" prop="reportedItemName"
                ><el-input
                  v-model.trim="form.reportedItemName"
                  maxlength="100"
                  placeholder="例如：宿舍空调、阅览室照明灯"
              /></el-form-item>
              <el-form-item label="故障分类" prop="faultType"
                ><el-select
                  v-model="form.faultType"
                  placeholder="选择最接近的故障分类"
                  style="width: 100%"
                  ><el-option
                    v-for="item in repair_fault_typ"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value" /></el-select
              ></el-form-item>
              <el-form-item label="故障描述" prop="description"
                ><el-input
                  v-model.trim="form.description"
                  type="textarea"
                  :rows="4"
                  maxlength="2000"
                  show-word-limit
                  placeholder="故障从什么时候开始？具体出现了什么情况？"
              /></el-form-item>
            </div>
            <div class="form-section">
              <h3><span>02</span>报修位置与联系方式</h3>
              <div class="two-fields">
                <el-form-item label="所属区域" prop="areaId"
                  ><el-select
                    v-model="form.areaId"
                    :loading="areasLoading"
                    :disabled="areasFailed"
                    placeholder="选择所在建筑或区域"
                    style="width: 100%"
                    ><el-option
                      v-for="area in areas"
                      :key="area.id"
                      :label="area.areaName"
                      :value="area.id" /></el-select
                ></el-form-item>
                <el-form-item label="楼层" prop="floorNo"
                  ><el-input-number
                    v-model="form.floorNo"
                    :min="0"
                    :max="100"
                    :precision="0"
                    controls-position="right"
                    style="width: 100%"
                  /><span class="field-tip">室外位置填 0</span></el-form-item
                >
              </div>
              <el-alert
                v-if="areasFailed"
                type="warning"
                :closable="false"
                title="区域选项加载失败"
                ><el-button link type="primary" @click="loadAreas"
                  >重新加载</el-button
                ></el-alert
              >
              <el-form-item label="具体位置" prop="locationDetail"
                ><el-input
                  v-model.trim="form.locationDetail"
                  maxlength="200"
                  placeholder="例如：A栋305宿舍，进门左侧空调"
              /></el-form-item>
              <el-form-item label="联系电话" prop="contactPhone"
                ><el-input
                  v-model.trim="form.contactPhone"
                  maxlength="30"
                  inputmode="tel"
                  placeholder="填写方便联系到你的电话"
              /></el-form-item>
            </div>
            <div class="form-section">
              <h3><span>03</span>现场照片<span v-if="!isEditing" class="optional">选填</span></h3>
              <template v-if="isEditing">
                <OrderPhotos :images="orderImages(editSource, '0')" />
                <p class="field-tip">本次修改保留原有照片。</p>
              </template>
              <RepairImages
                v-else
                v-model="photos"
                :disabled="creating"
                @busy="uploading = $event"
              />
            </div>
          </el-form>
        </template>
      </div>
      <template #footer
        ><div class="drawer-footer">
          <span v-if="uploading" class="muted">图片正在上传…</span>
          <div class="action-spacer"></div>
          <el-button :disabled="createBusy" @click="createOpen = false"
            >取消</el-button
          ><el-button
            type="primary"
            :loading="creating"
            :disabled="uploading || editLoading || editFailed || areasLoading || areasFailed"
            @click="submitCreate"
            >{{ isEditing ? '保存修改' : '提交报修' }}</el-button
          >
        </div></template
      >
    </el-drawer>

    <el-drawer
      v-model="detailOpen"
      title="工单详情"
      size="min(740px, 100vw)"
      class="my-order-detail"
      append-to-body
    >
      <div v-loading="detailLoading" class="detail-content">
        <el-result v-if="detailFailed" icon="warning" title="详情加载失败"
          ><template #extra
            ><el-button @click="showDetail(detailId)">重试</el-button></template
          ></el-result
        >
        <template v-else-if="detail">
          <header class="detail-heading">
            <span class="order-number">{{
              detail.orderNo || `工单 #${detail.id}`
            }}</span
            ><el-tag :type="stateOf(detail).color">{{
              stateOf(detail).label
            }}</el-tag>
            <el-tag v-if="isRework(detail)" type="danger" class="detail-rework-tag">
              {{ reworkLabel(detail) }}
            </el-tag>
            <h2>{{ detail.reportedItemName }}</h2>
            <p>{{ orderLocation(detail) }}</p>
          </header>
          <div class="detail-status" :class="`status-${stateOf(detail).color}`">
            <el-icon><InfoFilled /></el-icon
            ><span>{{ stateOf(detail).hint }}</span>
          </div>
          <section
            v-if="String(detail.status) === '6'"
            class="detail-section rejection-section"
          >
            <h3>驳回原因</h3>
            <p>{{ detail.remark || "未填写驳回原因" }}</p>
          </section>
          <section class="detail-section">
            <div class="section-heading">
              <h3>报修信息</h3>
              <span>{{ faultLabel(detail.faultType) }}</span>
            </div>
            <p class="long-text">
              {{ detail.description || "未填写故障描述" }}
            </p>
            <h4>原始报修照片</h4>
            <OrderPhotos :images="orderImages(detail, '0')" />
          </section>
          <RepairOrderFeedback :order="detail" :time-label="orderTime(detail.feedbackTime)" />
          <section v-if="hasRepair" class="detail-section">
            <h3>维修信息</h3>
            <div class="technician-contact">
              <div class="person-icon">
                <el-icon><User /></el-icon>
              </div>
              <div>
                <strong>{{ detail.assigneeName || "等待分配维修人员" }}</strong>
                <p>维修人员</p>
              </div>
              <div class="action-spacer"></div>
              <div class="phone-block">
                <span>联系电话</span
                ><strong>{{ detail.phoneNumber || "暂无联系电话" }}</strong>
              </div>
            </div>
            <h4>最近一次维修结果</h4>
            <p v-if="isRework(detail)" class="muted">以下为上次提交的维修记录，本次返修结果尚未提交。</p>
            <p v-if="detail.repairResult" class="long-text repair-result">
              {{ detail.repairResult }}
            </p>
            <p v-else class="muted">维修结果尚未提交</p>
            <template v-if="orderImages(detail, '1').length"
              ><h4>最近一次维修照片</h4>
              <OrderPhotos :images="orderImages(detail, '1')" label="维修照片"
            /></template>
          </section>
          <section class="detail-section">
            <h3>处理时间</h3>
            <ol class="detail-timeline">
              <li v-for="item in timeRecords" :key="item.label">
                <span>{{ item.label }}</span
                ><time>{{ orderTime(item.value) }}</time>
              </li>
            </ol>
          </section>
          <section class="detail-section">
            <h3>联系与位置</h3>
            <dl class="detail-fields">
              <dt>报修人</dt>
              <dd>{{ detail.reporterName || "本人" }}</dd>
              <dt>联系电话</dt>
              <dd>{{ detail.contactPhone || "—" }}</dd>
              <dt>报修位置</dt>
              <dd>{{ orderLocation(detail) }}</dd>
            </dl>
          </section>
          <section
            v-if="detail.remark && String(detail.status) !== '6'"
            class="detail-section"
          >
            <h3>备注</h3>
            <p class="long-text muted">{{ detail.remark }}</p>
          </section>
        </template>
      </div>
      <template #footer
        ><div class="drawer-footer">
          <el-button
            v-if="detail && !detailLoading && !detailFailed && canEdit(detail)"
            type="primary"
            plain
            :disabled="actionBusy || createBusy"
            @click="openEdit(detail)"
            >修改报修</el-button
          >
          <el-button
            v-if="
              detail && !detailLoading && !detailFailed && canCancel(detail)
            "
            :disabled="actionBusy"
            @click="runAction(detail, 'cancel')"
            >取消报修</el-button
          ><el-button
            v-if="
              detail && !detailLoading && !detailFailed && canConfirm(detail)
            "
            :disabled="actionBusy"
            @click="openFeedback(detail)"
            >反馈未修好</el-button
          >
          <div class="action-spacer"></div>
          <el-button @click="detailOpen = false">关闭</el-button
          ><el-button
            v-if="
              detail && !detailLoading && !detailFailed && canConfirm(detail)
            "
            type="primary"
            :loading="actionBusy"
            @click="runAction(detail, 'confirm')"
            >确认完成</el-button
          >
        </div></template
      >
    </el-drawer>

    <el-dialog
      v-model="feedbackOpen"
      title="反馈未修好"
      width="min(560px, 94vw)"
      :before-close="closeFeedback"
      :close-on-click-modal="false"
      :close-on-press-escape="!feedbackBusy"
      append-to-body
    >
      <p class="feedback-intro">请说明仍然存在的问题，方便维修人员继续处理。</p>
      <el-form label-position="top" @submit.prevent="submitFeedback"
        ><el-form-item label="问题说明" required
          ><el-input
            v-model="feedbackReason"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :disabled="feedbackSending"
            placeholder="例如：空调仍不制冷，运行十分钟后自动关机" /></el-form-item
        ><el-form-item label="补充照片（选填）"
          ><RepairImages
            v-model="feedbackPhotos"
            :disabled="feedbackSending"
            @busy="feedbackUploading = $event" /></el-form-item
      ></el-form>
      <template #footer
        ><el-button :disabled="feedbackBusy" @click="feedbackOpen = false"
          >取消</el-button
        ><el-button
          type="primary"
          :loading="feedbackSending"
          :disabled="feedbackUploading || !feedbackReason.trim()"
          @click="submitFeedback"
          >提交反馈</el-button
        ></template
      >
    </el-dialog>
  </div>
</template>

<script setup name="MyOrder">
import {
  Tickets,
  Plus,
  Refresh,
  Search,
  Tools,
  Location,
  Clock,
  User,
  ArrowRight,
  CircleCheck,
  Bell,
  InfoFilled,
} from "@element-plus/icons-vue";
import {
  listMyOrders,
  getMyOrder,
  createRepairOrder,
  updateMyOrder,
  cancelMyOrder,
  confirmMyOrder,
  reopenMyOrder,
} from "@/api/campus/myOrder";
import {
  orderStates,
  stateOf,
  canCancel,
  canEdit,
  canConfirm,
  orderLocation,
  orderTime,
  orderImages,
  attachmentPayload,
} from "./order";
import RepairImages from "./components/RepairImages.vue";
import OrderPhotos from "./components/OrderPhotos.vue";
import RepairOrderFeedback from "@/components/RepairOrderFeedback/index.vue";
import { isRework, reworkLabel } from "@/utils/repairOrder";
import { listArea } from "@/api/campus/area";

const { proxy } = getCurrentInstance();
const { repair_fault_typ } = useDict("repair_fault_typ");
const tabs = [
  {
    label: "全部",
    value: "",
  },
  ...orderStates,
];
const steps = ["已提交", "已派单", "处理中", "待确认", "已完成"];
const filters = reactive({
  orderNo: "",
  reportedItemName: "",
});
const dateRange = ref([]);
const appliedFilters = ref({});
const status = ref("");
const orders = ref([]);
const page = ref(1);
const limit = ref(9);
const total = ref(0);
const pendingCount = ref(null);
const loading = ref(false);
const loadFailed = ref(false);
const hasFilters = computed(() =>
  Boolean(status.value || Object.keys(appliedFilters.value).length),
);
let listRequest = 0;
let pendingRequest = 0;

function faultLabel(value) {
  return (
    repair_fault_typ.value.find((item) => String(item.value) === String(value))
      ?.label ||
    value ||
    "未分类"
  );
}

async function loadOrders() {
  const request = ++listRequest;
  refreshPendingCount();
  loading.value = true;
  loadFailed.value = false;
  try {
    const result = await listMyOrders({
      ...appliedFilters.value,
      status: status.value || undefined,
      pageNum: page.value,
      pageSize: limit.value,
    });
    if (request !== listRequest) return;
    if (!Array.isArray(result.rows) || !Number.isFinite(Number(result.total)))
      throw new Error("工单列表返回格式不正确");
    total.value = Number(result.total);
    const lastPage = Math.max(1, Math.ceil(total.value / limit.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      return loadOrders();
    }
    orders.value = result.rows.filter(Boolean);
  } catch {
    if (request === listRequest) {
      orders.value = [];
      total.value = 0;
      loadFailed.value = true;
    }
  } finally {
    if (request === listRequest) loading.value = false;
  }
}

async function refreshPendingCount() {
  const request = ++pendingRequest;
  try {
    // 使用分页总数，统计本人全部待确认工单，不带当前搜索条件。
    const result = await listMyOrders({ status: "3", pageNum: 1, pageSize: 1 });
    if (request !== pendingRequest) return;
    const count = Number(result.total);
    pendingCount.value = Number.isInteger(count) && count >= 0 ? count : null;
  } catch {
    // 提醒查询失败时不影响正常列表，也不把未知数量显示成 0。
    if (request === pendingRequest) pendingCount.value = null;
  }
}

function search() {
  const query = {};
  if (filters.orderNo) query.orderNo = filters.orderNo;
  if (filters.reportedItemName)
    query.reportedItemName = filters.reportedItemName;
  if (dateRange.value?.length === 2)
    query.params = {
      beginCreateTime: dateRange.value[0] + " 00:00:00",
      endCreateTime: dateRange.value[1] + " 23:59:59",
    };
  appliedFilters.value = query;
  page.value = 1;
  loadOrders();
}

function resetSearch() {
  Object.assign(filters, {
    orderNo: "",
    reportedItemName: "",
  });
  dateRange.value = [];
  status.value = "";
  search();
}

function selectStatus(value) {
  status.value = value;
  page.value = 1;
  loadOrders();
}

const detailOpen = ref(false);
const detailLoading = ref(false);
const detailFailed = ref(false);
const detailId = ref(null);
const detail = ref(null);
let detailRequest = 0;
const hasRepair = computed(
  () =>
    detail.value &&
    (detail.value.assigneeId != null ||
      ["1", "2", "3", "4"].includes(String(detail.value.status))),
);
const timeRecords = computed(() => {
  const order = detail.value || {};
  return [
    {
      label: "提交报修",
      value: order.createTime,
    },
    {
      label: "安排维修人员",
      value: order.dispatchTime,
    },
    {
      label: "维修人员接单",
      value: order.acceptTime,
    },
    {
      label: "提交维修结果",
      value: order.repairFinishTime,
    },
    {
      label: "确认完成",
      value: order.completedTime,
    },
  ].filter((item) => item.value);
});

async function showDetail(id) {
  const request = ++detailRequest;
  detailId.value = id;
  detail.value = null;
  detailOpen.value = true;
  detailLoading.value = true;
  detailFailed.value = false;
  try {
    const result = await getMyOrder(id);
    if (request !== detailRequest) return;
    if (!result.data) throw new Error("工单不存在");
    detail.value = result.data;
  } catch {
    if (request === detailRequest) detailFailed.value = true;
  } finally {
    if (request === detailRequest) detailLoading.value = false;
  }
}

const createOpen = ref(false);
const createForm = ref(null);
const creating = ref(false);
const uploading = ref(false);
const editId = ref(null);
const editSource = ref(null);
const editLoading = ref(false);
const editFailed = ref(false);
const isEditing = computed(() => editId.value != null);
const createBusy = computed(
  () => creating.value || uploading.value || editLoading.value,
);
const photos = ref([]);
const form = reactive({
  reportedItemName: "",
  faultType: "",
  areaId: null,
  floorNo: 1,
  locationDetail: "",
  contactPhone: "",
  description: "",
});
const rules = {
  reportedItemName: [
    {
      required: true,
      whitespace: true,
      message: "请填写报修对象",
      trigger: "blur",
    },
  ],
  faultType: [
    {
      required: true,
      message: "请选择故障分类",
      trigger: "change",
    },
  ],
  areaId: [
    {
      required: true,
      message: "请选择所属区域",
      trigger: "change",
    },
  ],
  floorNo: [
    {
      required: true,
      message: "请填写楼层",
      trigger: "change",
    },
  ],
  locationDetail: [
    {
      required: true,
      whitespace: true,
      message: "请填写具体位置",
      trigger: "blur",
    },
  ],
  description: [
    {
      required: true,
      whitespace: true,
      message: "请描述故障情况",
      trigger: "blur",
    },
  ],
  contactPhone: [
    {
      required: true,
      message: "请填写联系电话",
      trigger: "blur",
    },
    {
      pattern: /^[0-9+()\-\s]{6,30}$/,
      message: "请填写有效的联系电话",
      trigger: "blur",
    },
  ],
};
const areas = ref([]);
const areasLoading = ref(false);
const areasFailed = ref(false);

async function loadAreas() {
  if (areasLoading.value) return;
  areasLoading.value = true;
  areasFailed.value = false;
  try {
    const result = await listArea({ pageNum: 1, pageSize: 1000 });
    if (!Array.isArray(result.rows)) throw new Error("区域列表返回格式不正确");
    areas.value = result.rows;
  } catch {
    areasFailed.value = true;
  } finally {
    areasLoading.value = false;
  }
}

function fillForm(source) {
  for (const key of [
    "reportedItemName",
    "faultType",
    "locationDetail",
    "contactPhone",
    "description",
  ])
    form[key] = source?.[key] || "";
  form.areaId = source?.areaId ?? null;
  form.floorNo = source?.floorNo ?? 1;
  photos.value = [];
}

function openCreate(source) {
  if (createBusy.value) return;
  editId.value = null;
  editSource.value = null;
  editFailed.value = false;
  fillForm(source);
  createOpen.value = true;
  nextTick(() => createForm.value?.clearValidate());
  loadAreas();
}

async function openEdit(order) {
  if (createBusy.value || actionBusy.value || order?.id == null || !canEdit(order))
    return;
  editId.value = order.id;
  editSource.value = order;
  editLoading.value = true;
  editFailed.value = false;
  fillForm();
  createOpen.value = true;
  detailOpen.value = false;
  loadAreas();
  try {
    const result = await getMyOrder(order.id);
    if (!result.data) throw new Error("工单不存在");
    if (!canEdit(result.data)) {
      proxy.$modal.msgWarning("工单状态已变化，只有待派单、待接单的工单可以修改");
      createOpen.value = false;
      loadOrders();
      return;
    }
    editSource.value = result.data;
    fillForm(result.data);
  } catch {
    editFailed.value = true;
  } finally {
    editLoading.value = false;
    nextTick(() => createForm.value?.clearValidate());
  }
}

function closeCreate(done) {
  if (createBusy.value) {
    proxy.$modal.msgWarning("请等待上传或提交完成");
    return;
  }
  done();
}

async function submitCreate() {
  if (
    createBusy.value ||
    !createOpen.value ||
    editFailed.value ||
    areasLoading.value ||
    areasFailed.value
  )
    return;
  creating.value = true;
  try {
    if (!(await createForm.value?.validate().catch(() => false))) return;
    if (isEditing.value) {
      // 只提交可编辑业务字段，保留原照片，不传状态、报修人和派单信息。
      await updateMyOrder({ id: editId.value, ...form });
      proxy.$modal.msgSuccess("报修信息已修改");
    } else {
      await createRepairOrder({
        ...form,
        attachments: attachmentPayload(photos.value),
      });
      proxy.$modal.msgSuccess("报修已提交，可在列表中查看处理进度");
    }
    createOpen.value = false;
    if (isEditing.value) await loadOrders();
    else resetSearch();
  } catch {
    /* 失败保留表单，统一请求拦截器提示错误。 */
  } finally {
    creating.value = false;
  }
}

const actionBusy = ref(false);
const actionTarget = ref(null);

async function runAction(order, action) {
  if (
    actionBusy.value ||
    (action === "cancel" ? !canCancel(order) : !canConfirm(order))
  )
    return;
  actionBusy.value = true;
  actionTarget.value = order.id;
  try {
    await proxy.$modal.confirm(
      action === "cancel"
        ? "确定取消这张工单吗？取消后将停止安排维修。"
        : "确认故障已经修复？确认后本次工单将结束。",
    );
    await (action === "cancel"
      ? cancelMyOrder(order.id)
      : confirmMyOrder(order.id));
    proxy.$modal.msgSuccess(
      action === "cancel" ? "工单已取消" : "已确认完成，感谢你的反馈",
    );
    if (detail.value?.id === order.id) detailOpen.value = false;
    await loadOrders();
  } catch {
    /* 取消确认不发送请求，请求失败由拦截器提示。 */
  } finally {
    actionBusy.value = false;
    actionTarget.value = null;
  }
}

const feedbackOpen = ref(false);
const feedbackTarget = ref(null);
const feedbackReason = ref("");
const feedbackPhotos = ref([]);
const feedbackSending = ref(false);
const feedbackUploading = ref(false);
const feedbackBusy = computed(
  () => feedbackSending.value || feedbackUploading.value,
);

function openFeedback(order) {
  if (!canConfirm(order) || feedbackBusy.value || actionBusy.value) return;
  feedbackTarget.value = order;
  feedbackReason.value = "";
  feedbackPhotos.value = [];
  feedbackOpen.value = true;
}

function closeFeedback(done) {
  if (feedbackBusy.value) {
    proxy.$modal.msgWarning("请等待上传或提交完成");
    return;
  }
  done();
}

async function submitFeedback() {
  if (feedbackBusy.value || !feedbackOpen.value || !feedbackTarget.value)
    return;
  const reason = feedbackReason.value.trim();
  if (!reason || reason.length > 500) {
    proxy.$modal.msgWarning("请填写500字以内的问题说明");
    return;
  }
  feedbackSending.value = true;
  try {
    await reopenMyOrder(feedbackTarget.value.id, {
      reason,
      attachments: attachmentPayload(feedbackPhotos.value, "2"),
    });
    proxy.$modal.msgSuccess("反馈已提交，请等待维修人员继续处理");
    feedbackOpen.value = false;
    if (detail.value?.id === feedbackTarget.value.id) detailOpen.value = false;
    await loadOrders();
  } catch {
    /* 保留说明与照片，方便重试。 */
  } finally {
    feedbackSending.value = false;
  }
}

loadOrders();
</script>

<style scoped>
.my-order-page {
  padding: 28px;
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-lighter);
  min-height: calc(100vh - 84px);
}

.page-heading,
.heading-main,
.heading-actions,
.card-top,
.card-title-row,
.card-meta,
.assigned-person,
.card-actions,
.drawer-footer,
.technician-contact,
.section-heading,
.records-heading {
  display: flex;
  align-items: center;
}

.page-heading {
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
}

.heading-main {
  gap: 14px;
}

.heading-icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border: 1px solid var(--el-color-primary-light-8);
  border-radius: 14px;
  font-size: 24px;
}

.page-heading h1 {
  margin: 0 0 6px;
  font-size: 25px;
  font-weight: 650;
  letter-spacing: 1px;
}

.page-heading p {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.heading-description {
  color: var(--el-text-color-secondary);
}

.heading-actions {
  flex-shrink: 0;
  gap: 10px;
}

.heading-actions .el-button + .el-button {
  margin-left: 0;
}

.service-note {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 16px;
  margin-bottom: 22px;
  background: var(--el-color-primary-light-9);
  border-radius: 9px;
  color: var(--el-color-primary);
  font-size: 13px;
  line-height: 1.7;
}

.service-note .el-icon {
  flex-shrink: 0;
  font-size: 17px;
}

.orders-panel {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  overflow: hidden;
}

.status-tabs {
  display: flex;
  padding: 0 24px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  gap: 26px;
  overflow-x: auto;
}

.status-tabs button {
  flex-shrink: 0;
  position: relative;
  padding: 20px 0 17px;
  background: none;
  border: 0;
  border-bottom: 3px solid transparent;
  color: var(--el-text-color-regular);
  font-size: 14px;
  cursor: pointer;
}

.status-tabs button.active {
  color: var(--el-color-primary);
  border-bottom-color: var(--el-color-primary);
  font-weight: 600;
}

.status-tabs button:hover {
  color: var(--el-color-primary);
}

.status-tabs button.has-pending {
  padding-right: 22px;
}

.pending-count {
  position: absolute;
  top: 11px;
  right: -1px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 2px solid var(--el-bg-color);
  border-radius: 10px;
  background: var(--el-color-danger);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
}

button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
}

.search-form {
  display: grid;
  grid-template-columns:
    minmax(150px, 1fr) minmax(180px, 1fr) minmax(280px, 1.4fr)
    auto;
  align-items: start;
  gap: 16px;
  margin: 22px 24px 0;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.search-form .el-form-item {
  margin-bottom: 0;
  min-width: 0;
}

.search-form :deep(.el-form-item__label) {
  color: var(--el-text-color-regular);
  font-size: 12px;
  margin-bottom: 7px;
}

.search-form :deep(.el-range-editor.el-input__wrapper) {
  width: 100%;
  box-sizing: border-box;
}

.search-actions {
  display: flex;
  align-items: center;
  padding-top: 28px;
}

.records-heading {
  margin: 22px 24px 18px;
  justify-content: space-between;
  gap: 10px;
}

.records-heading h2 {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.records-heading h2 span {
  display: inline-flex;
  align-items: center;
  min-width: 22px;
  justify-content: center;
  border-radius: 5px;
  padding: 2px 6px;
  font-size: 12px;
  background: var(--el-fill-color);
  color: var(--el-text-color-secondary);
}

.records-heading p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.records-body {
  min-height: 300px;
  margin: 0 24px 24px;
}

.order-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.repair-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 19px 19px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  transition:
    border-color 0.18s,
    box-shadow 0.18s;
}

.repair-card:hover {
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 5px 18px rgb(25 54 87 / 6%);
}

.repair-card.awaiting-confirm {
  border-color: var(--el-color-primary-light-5);
}

.card-top {
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 19px;
}

.order-number {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.card-top .el-tag {
  flex-shrink: 0;
}

.card-title-row {
  gap: 11px;
  align-items: flex-start;
  min-width: 0;
}

.card-title-row > div:last-child {
  min-width: 0;
}

.item-icon,
.person-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 11px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  font-size: 19px;
}

.title-link {
  padding: 0;
  background: none;
  border: 0;
  color: var(--el-text-color-primary);
  font-size: 17px;
  font-weight: 600;
  text-align: left;
  line-height: 1.5;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.title-link:hover {
  color: var(--el-color-primary);
}

.fault-type {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.card-description {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  min-height: 42px;
  margin: 16px 0 12px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.card-meta {
  gap: 7px;
  margin-top: 9px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
  align-items: flex-start;
}

.card-meta .el-icon {
  flex-shrink: 0;
  margin-top: 3px;
  font-size: 14px;
}

.card-meta span {
  overflow-wrap: anywhere;
}

.assigned-person {
  gap: 7px;
  font-size: 12px;
  margin: 13px 0 0;
  color: var(--el-text-color-regular);
}

.assigned-person .el-icon {
  color: var(--el-text-color-secondary);
}

.muted {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.mini-progress {
  display: flex;
  padding: 0;
  list-style: none;
  margin: 22px 0 18px;
}

.mini-progress li {
  position: relative;
  flex: 1;
  display: grid;
  justify-items: center;
  gap: 7px;
  color: var(--el-text-color-placeholder);
  font-size: 10px;
  white-space: nowrap;
}

.mini-progress li::before {
  content: "";
  position: absolute;
  left: -50%;
  width: 100%;
  top: 4px;
  height: 1px;
  background: var(--el-border-color);
}

.mini-progress li:first-child::before {
  display: none;
}

.mini-progress i {
  position: relative;
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-border-color);
}

.mini-progress li.done {
  color: var(--el-color-primary);
}

.mini-progress li.done::before,
.mini-progress li.done i {
  background: var(--el-color-primary);
}

.mini-progress li.current i {
  box-shadow: 0 0 0 3px var(--el-color-primary-light-8);
}

.order-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
.detail-rework-tag { margin-left: 8px; }
.rework-hint {
  margin: 0 0 14px;
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.7;
}
.card-rejection {
  border-radius: 7px;
  padding: 10px 12px;
  margin: 17px 0;
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.6;
}

.card-rejection p {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 3px 0 0;
  overflow-wrap: anywhere;
}

.closed-hint {
  margin: 20px 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.confirm-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--el-color-primary);
  font-size: 12px;
  margin: 0 0 14px;
}

.card-actions {
  margin-top: auto;
  border-top: 1px solid var(--el-border-color-lighter);
  padding-top: 11px;
  gap: 10px;
  min-height: 38px;
}

.card-actions .el-button {
  font-size: 12px;
}

.card-actions .el-button + .el-button {
  margin-left: 0;
}

.action-spacer {
  flex: 1;
}

.next-icon {
  margin-left: 3px;
}

.page-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0 24px 24px;
  overflow-x: auto;
}

.drawer-intro {
  margin-bottom: 26px;
}

.report-editor {
  min-height: 180px;
}

.drawer-intro .editing-order {
  margin-top: 10px;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.drawer-intro h2 {
  font-size: 22px;
  margin: 0 0 9px;
}

.drawer-intro p,
.feedback-intro {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.8;
  margin: 0;
}

.feedback-intro {
  margin-bottom: 20px;
}

.form-section {
  margin-bottom: 28px;
}

.form-section h3 {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 14px;
  margin: 0 0 20px;
}

.form-section h3 > span:first-child {
  color: var(--el-color-primary);
  border-radius: 5px;
  background: var(--el-color-primary-light-9);
  padding: 4px 6px;
  font-size: 11px;
}

.optional {
  color: var(--el-text-color-placeholder);
  font-size: 12px;
  font-weight: normal;
}

.two-fields {
  display: grid;
  grid-template-columns: 1fr 130px;
  gap: 16px;
}

.field-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.drawer-footer {
  gap: 10px;
  width: 100%;
}

.drawer-footer .el-button + .el-button {
  margin-left: 0;
}

.detail-content {
  min-height: 180px;
}

.detail-heading {
  position: relative;
  padding-bottom: 21px;
}

.detail-heading > .el-tag {
  float: right;
}

.detail-heading h2 {
  margin: 15px 0 10px;
  font-size: 25px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.detail-heading p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.detail-status {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 13px 15px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.7;
}

.detail-status .el-icon {
  margin-top: 4px;
  flex-shrink: 0;
}

.detail-status.status-danger {
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}

.detail-status.status-success {
  background: var(--el-color-success-light-9);
  color: var(--el-color-success);
}

.detail-status.status-info {
  background: var(--el-fill-color);
  color: var(--el-text-color-secondary);
}

.detail-section {
  padding: 25px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.detail-section:last-child {
  border-bottom: 0;
}

.detail-section h3 {
  font-size: 15px;
  margin: 0 0 16px;
}

.detail-section h4 {
  font-size: 13px;
  margin: 22px 0 12px;
  font-weight: normal;
  color: var(--el-text-color-regular);
}

.section-heading {
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
}

.section-heading h3 {
  margin: 0;
}

.section-heading > span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.long-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.9;
  font-size: 14px;
  margin: 0;
}

.rejection-section h3,
.rejection-section p {
  color: var(--el-color-danger);
}

.rejection-section p {
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0;
}

.technician-contact {
  gap: 12px;
  padding: 15px;
  margin-bottom: 18px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
  flex-wrap: wrap;
}

.technician-contact strong {
  font-size: 14px;
}

.technician-contact p,
.phone-block span {
  display: block;
  font-size: 12px;
  margin: 5px 0 0;
  color: var(--el-text-color-secondary);
}

.phone-block {
  text-align: right;
}

.phone-block strong {
  display: block;
  margin-top: 5px;
}

.repair-result {
  border-left: 3px solid var(--el-color-primary);
  padding-left: 14px;
}

.detail-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
}

.detail-timeline li {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  position: relative;
  border-left: 1px solid var(--el-border-color);
  padding: 0 0 22px 19px;
  margin-left: 5px;
  font-size: 13px;
}

.detail-timeline li::before {
  content: "";
  width: 7px;
  height: 7px;
  position: absolute;
  left: -4px;
  top: 4px;
  background: var(--el-color-primary);
  border-radius: 50%;
}

.detail-timeline li:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}

.detail-timeline time {
  color: var(--el-text-color-secondary);
}

.detail-fields {
  display: grid;
  grid-template-columns: 85px 1fr;
  gap: 15px;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}

.detail-fields dt {
  color: var(--el-text-color-secondary);
}

.detail-fields dd {
  margin: 0;
  overflow-wrap: anywhere;
}

@media (max-width: 1400px) {
  .search-form {
    grid-template-columns: 1fr 1fr;
  }

  .search-actions {
    align-self: end;
    padding-top: 0;
  }

  .status-tabs {
    gap: 22px;
  }
}

@media (max-width: 1150px) {
  .order-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .my-order-page {
    padding: 20px;
  }
}

@media (max-width: 680px) {
  .my-order-page {
    padding: 14px;
  }

  .page-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 16px;
  }

  .heading-actions {
    align-self: flex-end;
  }

  .page-heading h1 {
    font-size: 22px;
  }

  .heading-icon {
    width: 43px;
    height: 43px;
  }

  .status-tabs {
    padding: 0 16px;
    gap: 22px;
  }

  .search-form {
    grid-template-columns: 1fr;
    margin: 18px 16px 0;
  }

  .search-actions {
    justify-content: flex-end;
  }

  .records-heading {
    margin: 20px 16px 16px;
  }

  .records-body {
    margin: 0 16px 18px;
  }

  .order-grid {
    grid-template-columns: 1fr;
  }

  .page-footer {
    padding: 0 16px 18px;
  }

  .two-fields {
    grid-template-columns: 1fr 110px;
  }

  .detail-timeline li {
    flex-wrap: wrap;
    gap: 4px;
  }

  .drawer-footer {
    flex-wrap: wrap;
  }

  .card-actions {
    flex-wrap: wrap;
  }
}
</style>
