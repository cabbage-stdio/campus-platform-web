<template>
  <div class="campus-home">
    <div class="home-content">
      <header class="welcome">
        <div class="welcome-copy">
          <div class="welcome-kicker">
            <span class="badge brand"><i />{{ roleLabel }}</span
            ><span>校园日常 / {{ monthName }}</span>
          </div>
          <p class="welcome-name">
            {{ greeting }}，{{ user.nickName || user.name || "校园用户" }}
          </p>
          <h1>{{ headlines[profile] }}</h1>
          <!-- <p class="welcome-subtitle">{{ subtitles[profile] }}</p> -->
          <StudyDoodle class="study-doodle" />
        </div>
        <div class="welcome-art" aria-hidden="true">
          <span class="art-label">一处校园，许多日常</span>
          <CampusArtwork />
          <div class="welcome-date">
            <b>{{ dayNumber }}</b
            ><span>{{ monthLabel }}<br />{{ year }} · {{ weekday }}</span>
          </div>
        </div>
      </header>

      <div class="home-tools">
        <span
          >{{ dateLabel
          }}<span v-if="updatedAt"> · {{ updatedAt }} 更新</span></span
        >
        <el-button :icon="Refresh" :loading="loading" @click="refresh"
          >刷新</el-button
        >
      </div>
      <div v-if="errors.length" class="load-warning" role="alert">
        <el-icon><Warning /></el-icon
        ><span>部分数据暂未加载成功，未知数量以“—”显示。</span
        ><button type="button" :disabled="loading" @click="refresh">
          重新加载
        </button>
      </div>

      <main class="home-grid" :aria-busy="loading">
        <section
          v-loading="loading"
          class="panel task-card"
          aria-labelledby="task-title"
        >
          <div class="task-top">
            <span
              ><el-icon
                ><component
                  :is="profile === 'student' ? Clock : Tools" /></el-icon
              >{{ feature.note }}</span
            ><span class="badge" :class="feature.tone"
              ><i />{{ repairLabel(feature.status, feature.tag) }}</span
            >
          </div>
          <h2 id="task-title">{{ feature.title }}</h2>
          <div class="task-resource">
            <strong>{{ feature.object }}</strong
            ><span>{{ feature.location }}</span>
          </div>
          <p v-if="feature.time" class="task-time">
            <el-icon
              ><component
                :is="profile === 'student' ? Calendar : Clock" /></el-icon
            >{{ feature.time }}
          </p>
          <div class="task-bottom">
            <p>{{ feature.hint }}</p>
            <button
              type="button"
              class="primary-button"
              :disabled="feature.disabled || loading"
              @click="feature.run"
            >
              {{ feature.action }}<el-icon><ArrowRight /></el-icon>
            </button>
          </div>
          <button
            v-if="reminder"
            type="button"
            class="reminder"
            :disabled="loading || !reminderRoute"
            @click="reminder.run"
          >
            <span
              ><el-icon><ChatDotSquare /></el-icon>{{ reminder.text }}</span
            ><b
              >{{ reminder.action }}<el-icon><Right /></el-icon
            ></b>
          </button>
        </section>

        <section class="panel shortcut-panel" aria-labelledby="shortcut-title">
          <div class="panel-heading">
            <h2 id="shortcut-title">快捷入口</h2>
            <span>常用服务</span>
          </div>
          <div v-if="shortcuts.length" class="shortcut-grid">
            <button
              v-for="item in shortcuts"
              :key="item.label"
              type="button"
              class="shortcut"
              @click="go(item.key, item.query)"
            >
              <span class="shortcut-icon"
                ><el-icon><component :is="item.icon" /></el-icon
                ><i
                  v-if="item.attention"
                  class="action-dot"
                  aria-hidden="true"
                />
                <span v-if="item.attention" class="attention-text"
                  >有待处理事项</span
                ></span
              ><b>{{ item.label }}</b
              ><small>{{ item.description }}</small>
            </button>
          </div>
          <div v-else class="panel-empty">
            <el-icon><Grid /></el-icon>
            <p>暂未配置校园服务入口</p>
            <small>请联系管理员核对菜单权限</small>
          </div>
        </section>

        <section
          v-if="profile === 'admin'"
          v-loading="loading"
          class="panel records-panel trend-panel"
          aria-labelledby="trend-title"
        >
          <div class="panel-heading">
            <h2 id="trend-title">近 7 日报修趋势</h2>
            <span>按提交日期统计</span>
          </div>
          <div v-if="trendFailed" class="panel-empty">
            <p>趋势暂不可用</p>
            <button type="button" class="text-button" @click="refresh">
              重新加载
            </button>
          </div>
          <template v-else
            ><div class="chart-legend">
              <i />报修工单<span
                >合计
                {{ trend.reduce((sum, item) => sum + (item.total || 0), 0) }}
                单</span
              >
            </div>
            <div class="trend-chart" role="img" :aria-label="trendDescription">
              <div v-for="item in trend" :key="item.date" class="chart-day">
                <span>{{ item.total }}</span
                ><i
                  :style="{
                    height: `${item.total ? Math.max(4, (item.total / trendMax) * 100) : 0}px`,
                  }"
                /><small>{{ item.date.slice(5).replace("-", "/") }}</small>
              </div>
            </div></template
          >
        </section>
        <section
          v-else
          v-loading="loading"
          class="panel records-panel"
          aria-labelledby="records-title"
        >
          <div class="panel-heading">
            <h2 id="records-title">
              {{ profile === "technician" ? "我的维修任务" : "最近记录" }}
            </h2>
            <button
              v-if="recordRoute"
              type="button"
              class="text-button"
              @click="go(recordRoute)"
            >
              查看全部<el-icon><ArrowRight /></el-icon>
            </button>
          </div>
          <div v-if="records.length" class="record-list">
            <button
              v-for="record in records"
              :key="record.key"
              type="button"
              class="record"
              :disabled="record.disabled"
              @click="record.run"
            >
              <span class="record-icon"
                ><el-icon
                  ><component
                    :is="
                      record.kind === 'booking' ? OfficeBuilding : Tools
                    " /></el-icon></span
              ><span class="record-text"
                ><b>{{ record.title }}</b
                ><small>{{ record.description }}</small></span
              ><span class="badge" :class="record.tone"
                ><i />{{ repairLabel(record.status, record.tag) }}</span
              ><el-icon class="record-arrow"><ArrowRight /></el-icon>
            </button>
          </div>
          <div v-else class="panel-empty">
            <el-icon><Document /></el-icon>
            <p>
              {{
                errors.includes("bookings") || errors.includes("orders")
                  ? "记录暂未加载成功"
                  : "暂无服务记录"
              }}
            </p>
            <small>预约和报修进度会保留在这里</small>
          </div>
        </section>

        <section
          v-loading="loading"
          class="panel notice-panel"
          aria-labelledby="notice-title"
        >
          <div class="panel-heading">
            <h2 id="notice-title">校园公告</h2>
            <button
              type="button"
              class="text-button"
              @click="noticeListOpen = true"
            >
              更多<el-icon><ArrowRight /></el-icon>
            </button>
          </div>
          <div v-if="noticesFailed" class="panel-empty">
            <p>公告加载失败</p>
            <button type="button" class="text-button" @click="refresh">
              重新加载
            </button>
          </div>
          <template v-else-if="notices.length"
            ><button
              v-for="notice in notices.slice(0, 2)"
              :key="notice.noticeId"
              type="button"
              class="notice-item"
              @click="openNotice(notice)"
            >
              <span class="notice-date"
                ><b>{{ noticeDate(notice).day }}</b
                ><small>{{ noticeDate(notice).month }} 月</small></span
              ><span class="notice-text"
                ><b>{{ notice.noticeTitle }}</b
                ><small>{{ noticeSummary(notice) }}</small></span
              ><i v-if="!notice.isRead" class="unread-dot" aria-label="未读" />
            </button>
            <p class="notice-footer">
              <el-icon><Bell /></el-icon>服务通知，及时了解
            </p></template
          >
          <div v-else class="panel-empty">
            <el-icon><Bell /></el-icon>
            <p>暂无校园公告</p>
            <small>新的服务通知将在这里显示</small>
          </div>
        </section>
      </main>

      <section class="statistics" aria-label="服务统计">
        <button
          v-for="item in statistics"
          :key="item.label"
          type="button"
          class="stat"
          :disabled="item.disabled || loading"
          :title="item.value == null ? '数量暂不可用，请刷新重试' : item.hint"
          @click="item.run"
        >
          <span
            >{{ item.label
            }}<i
              v-if="item.attention && !item.disabled"
              class="action-dot action-dot--inline"
              aria-hidden="true"
            /><span
              v-if="item.attention && !item.disabled"
              class="attention-text"
              >有待处理事项</span
            ></span
          ><strong>{{
            loading
              ? "…"
              : item.value == null
                ? "—"
                : String(item.value).padStart(2, "0")
          }}</strong
          ><small
            >{{ item.hint }}<el-icon><Right /></el-icon
          ></small>
        </button>
      </section>
    </div>

    <el-dialog
      v-model="noticeListOpen"
      title="校园公告"
      width="560px"
      style="max-width: calc(100vw - 32px)"
    >
      <div v-if="noticesFailed" class="notice-list-empty">
        公告加载失败，请刷新首页后重试。
      </div>
      <div v-else-if="!notices.length" class="notice-list-empty">
        暂无校园公告
      </div>
      <button
        v-for="notice in notices"
        :key="notice.noticeId"
        type="button"
        class="notice-list-row"
        @click="openNotice(notice)"
      >
        <span>{{ notice.noticeTitle }}</span
        ><small>{{ notice.createTime?.slice(0, 10) }}</small>
      </button>
      <p class="notice-list-tip">展示最近发布的 {{ notices.length }} 条公告</p>
    </el-dialog>
    <NoticeDetail ref="noticeDetail" />
  </div>
</template>

<script setup name="Index">
import { computed, ref, watch } from "vue";
import {
  Refresh,
  Warning,
  Clock,
  Calendar,
  Tools,
  ArrowRight,
  Right,
  ChatDotSquare,
  Grid,
  OfficeBuilding,
  Document,
  Bell,
  Plus,
  CircleCheck,
  Folder,
  DataAnalysis,
} from "@element-plus/icons-vue";
import { useDict } from "@/utils/dict";
import { markNoticeRead } from "@/api/system/notice";
import NoticeDetail from "@/layout/components/HeaderNotice/DetailView.vue";
import CampusArtwork from "./home/CampusArtwork.vue";
import StudyDoodle from "./home/StudyDoodle.vue";
import useCampusHome from "./home/useCampusHome";
import { bookingTime } from "@/utils/seatBooking";

const {
  user,
  now,
  profile,
  roleLabel,
  routes,
  can,
  go,
  refresh,
  loading,
  errors,
  feature,
  reminder,
  attention,
  statistics,
  records,
  notices,
  noticesFailed,
  trend,
  trendFailed,
} = useCampusHome();
const { repair_order_status } = useDict("repair_order_status");
const headlines = {
  student: "把今天，安排得刚刚好",
  teacher: "专注教学，琐事交给我们",
  technician: "每一次修好，让校园更好",
  admin: "井然有序，是校园的日常",
};
const subtitles = {
  student: "找到好位置，也照顾好每一件小事",
  teacher: "教学之外的琐事，让校园服务来处理",
  technician: "位置、问题、进度，今天的任务一目了然",
  admin: "把握校园服务动态，让每一项需求及时得到回应",
};
const dateParts = computed(() =>
  Object.fromEntries(
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "long",
      day: "2-digit",
      weekday: "long",
      hour: "numeric",
      hourCycle: "h23",
    })
      .formatToParts(now.value)
      .map((part) => [part.type, part.value]),
  ),
);
const monthName = computed(() =>
  new Intl.DateTimeFormat("en", { timeZone: "Asia/Shanghai", month: "long" })
    .format(now.value)
    .toUpperCase(),
);
const monthLabel = computed(() => `${dateParts.value.month}月`);
const dayNumber = computed(() => dateParts.value.day);
const year = computed(() => dateParts.value.year);
const weekday = computed(() => dateParts.value.weekday);
const dateLabel = computed(
  () =>
    `${year.value} 年 ${monthLabel.value} ${dayNumber.value} 日 · ${weekday.value}`,
);
const greeting = computed(() =>
  Number(dateParts.value.hour) < 6
    ? "夜深了"
    : Number(dateParts.value.hour) < 12
      ? "上午好"
      : Number(dateParts.value.hour) < 18
        ? "下午好"
        : "晚上好",
);
const updatedAt = ref("");
watch(loading, (value) => {
  if (!value)
    updatedAt.value = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(Date.now());
});
const recordRoute = computed(() =>
  profile.value === "technician"
    ? routes.value.technician && "technician"
    : routes.value.myOrders
      ? "myOrders"
      : routes.value.bookings && "bookings",
);
const reminderRoute = computed(
  () =>
    routes.value[
      profile.value === "admin"
        ? "orders"
        : profile.value === "technician"
          ? "technician"
          : "myOrders"
    ],
);
const shortcuts = computed(() => {
  const repair = [
    {
      key: "myOrders",
      label: "提交报修",
      description: "有问题，随手报",
      icon: Plus,
      permission: "campus:order:add",
      query: { homeAction: "create" },
    },
    {
      key: "myOrders",
      label: "我的报修",
      attention: attention.value.confirm,
      description: "看看处理进度",
      icon: Tools,
      permission: "campus:order:my:query",
    },
  ];
  const options =
    profile.value === "admin"
      ? [
          {
            key: "orders",
            label: "报修工单",
            attention: attention.value.dispatch,
            description: "派单与处理跟踪",
            icon: Folder,
            permission: "campus:order:list",
          },
          {
            key: "bookingAdmin",
            label: "预约管理",
            description: "查看预约情况",
            icon: DataAnalysis,
            permission: "campus:booking:list",
          },
          {
            key: "seatAdmin",
            label: "座位管理",
            description: "维护座位信息",
            icon: OfficeBuilding,
            permission: "campus:seat:list",
          },
          {
            key: "devices",
            label: "设备管理",
            description: "维护设备资料",
            icon: Grid,
            permission: "campus:device:list",
          },
        ]
      : profile.value === "technician"
        ? [
            {
              key: "technician",
              label: "待接单",
              attention: attention.value.accept,
              description: "查看受派任务",
              icon: Folder,
              permission: "campus:order:technician:list",
              query: { homeStatus: "1" },
            },
            {
              key: "technician",
              label: "处理中",
              attention: attention.value.repair,
              description: "继续当前维修",
              icon: Tools,
              permission: "campus:order:technician:list",
              query: { homeStatus: "2" },
            },
            {
              key: "technician",
              label: "维修记录",
              description: "查看全部任务",
              icon: CircleCheck,
              permission: "campus:order:technician:list",
              query: { homeStatus: "" },
            },
          ]
        : profile.value === "student"
          ? [
              {
                key: "seats",
                label: "预约座位",
                description: "选个安静的位置",
                icon: OfficeBuilding,
                permission: "campus:booking:seats",
              },
              {
                key: "bookings",
                label: "我的预约",
                attention: attention.value.booking,
                description: "签到与预约记录",
                icon: Calendar,
                permission: "campus:booking:my",
              },
              ...repair,
            ]
          : [
              ...repair,
              {
                key: "myOrders",
                label: "待确认结果",
                attention: attention.value.confirm,
                description: "验收维修结果",
                icon: CircleCheck,
                permission: "campus:order:my:query",
                query: { homeStatus: "3" },
              },
            ];
  return options.filter(
    (item) => routes.value[item.key] && can(item.permission),
  );
});
function repairLabel(status, fallback) {
  return status == null
    ? fallback
    : repair_order_status.value.find(
        (item) => String(item.value) === String(status),
      )?.label || fallback;
}
const trendMax = computed(() =>
  Math.max(1, ...trend.value.map((item) => item.total || 0)),
);
const trendDescription = computed(() =>
  trend.value
    .map((item) => `${item.date}：${item.total ?? "未知"} 单`)
    .join("；"),
);
const noticeListOpen = ref(false);
const noticeDetail = ref(null);
function noticeDate(notice) {
  const time = bookingTime(notice.createTime);
  if (!Number.isFinite(time)) return { day: "—", month: "—" };
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      month: "numeric",
      day: "2-digit",
    })
      .formatToParts(time)
      .map((part) => [part.type, part.value]),
  );
  return parts;
}
function noticeSummary(notice) {
  return (
    new DOMParser()
      .parseFromString(notice.noticeContent || "", "text/html")
      .body.textContent.trim() || "点击查看公告详情"
  );
}
async function openNotice(notice) {
  noticeListOpen.value = false;
  noticeDetail.value.open(notice);
  if (!notice.isRead) {
    try {
      await markNoticeRead(notice.noticeId);
      notice.isRead = true;
    } catch {
      /* Request utility reports the failure; retain unread state. */
    }
  }
}
</script>

<style scoped>
.campus-home {
  --home-bg: #fff;
  --home-surface: var(--el-bg-color);
  --home-ink: #20242b;
  --home-muted: #626975;
  --home-line: #e5e7eb;
  --home-accent: #385573;
  --home-soft: #f1f4f7;
  --home-art: #8996a6;
  --home-amber: #8e5b0b;
  --home-amber-bg: #fff4dd;
  --home-success: #176c52;
  --home-success-bg: #edf5f0;
  --el-color-primary: var(--home-accent);
  --el-color-primary-light-9: var(--home-soft);
  min-height: calc(100vh - 84px);
  background: var(--home-bg);
  color: var(--home-ink);
  padding: 26px 32px 22px;
}
.home-content {
  max-width: 1380px;
  margin: 0 auto;
}
.campus-home h1,
.campus-home h2,
.campus-home p {
  margin: 0;
}
.campus-home button {
  font: inherit;
  cursor: pointer;
}
.campus-home button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.campus-home button:focus-visible {
  outline: 2px solid var(--home-accent);
  outline-offset: 3px;
}
.campus-home .el-icon {
  flex-shrink: 0;
}
.welcome {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(300px, 1fr);
  gap: 30px;
  align-items: center;
  min-height: 153px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--home-line);
}
.welcome-copy {
  min-width: 0;
}
.welcome-kicker {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 10px;
  letter-spacing: 1.3px;
  color: var(--home-muted);
}
.welcome-name {
  font-size: 12px;
  color: var(--home-muted);
  margin-top: 10px !important;
}
.welcome h1 {
  font-size: 30px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: -1px;
  margin: 5px 0 6px;
}
.welcome-subtitle {
  font-size: 12px;
  line-height: 1.8;
  color: var(--home-muted);
}
.study-doodle {
  display: block;
  width: min(320px, 85%);
  height: 28px;
  margin-top: 2px;
  color: var(--home-art);
  pointer-events: none;
}
.welcome-art {
  height: 138px;
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 24px 90px 0 0;
  color: var(--home-art);
}
.welcome-art:before {
  content: "";
  position: absolute;
  left: 25px;
  right: 90px;
  top: 0;
  bottom: 0;
  border: 1px solid var(--home-line);
  border-radius: 120px 120px 0 0;
  background: var(--home-soft);
  opacity: 0.7;
}
.welcome-art :deep(svg) {
  position: relative;
  width: 100%;
  height: 115px;
}
.art-label {
  position: absolute;
  z-index: 1;
  left: 48px;
  top: 11px;
  font-size: 10px;
  letter-spacing: 1px;
  color: var(--home-muted);
}
.welcome-date {
  position: absolute;
  right: 0;
  bottom: 14px;
  border-left: 1px solid var(--home-line);
  padding-left: 19px;
}
.welcome-date > b {
  font-size: 44px;
  font-family: Consolas, monospace;
  font-weight: 400;
  line-height: 1.1;
}
.welcome-date > span {
  display: block;
  font-size: 10px;
  line-height: 1.8;
  margin-top: 7px;
  color: var(--home-muted);
}
.home-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 54px;
  color: var(--home-muted);
  font-size: 11px;
}
.home-tools .el-button {
  background: var(--home-surface);
  border-color: var(--home-line);
  color: var(--home-muted);
  height: 30px;
}
.load-warning {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  margin-bottom: 18px;
  background: var(--home-amber-bg);
  color: var(--home-amber);
  font-size: 12px;
  border-radius: 7px;
}
.load-warning > button {
  margin-left: auto;
  border: 0;
  background: none;
  color: inherit;
  white-space: nowrap;
  min-height: 28px;
}
.home-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr);
  gap: 20px;
  align-items: stretch;
}
.panel {
  min-width: 0;
  border: 1px solid var(--home-line);
  border-radius: 12px;
  background: var(--home-surface);
  overflow: hidden;
}
.task-card {
  padding: 24px 26px;
  display: flex;
  flex-direction: column;
  border-left: 3px solid var(--home-art);
}
.task-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.task-top > span:first-child {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--home-muted);
  font-size: 12px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  border-radius: 4px;
  padding: 5px 8px;
  font-size: 11px;
  line-height: 1.3;
  background: var(--el-fill-color-light);
  color: var(--home-muted);
  letter-spacing: 0;
}
.badge i {
  height: 4px;
  width: 4px;
  border-radius: 50%;
  background: currentColor;
}
.badge.brand {
  color: var(--home-accent);
  background: var(--home-soft);
}
.badge.green {
  color: var(--home-success);
  background: var(--home-success-bg);
}
.badge.amber {
  color: var(--home-amber);
  background: var(--home-amber-bg);
}
.task-card h2 {
  font-size: 25px;
  line-height: 1.5;
  margin: 23px 0 19px;
  font-weight: 600;
  letter-spacing: -0.6px;
}
.task-resource {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px 16px;
}
.task-resource strong {
  font-size: 23px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.task-resource > span {
  font-size: 12px;
  color: var(--home-muted);
}
.task-time {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12px;
  color: var(--home-muted);
  line-height: 1.8;
  margin-top: 14px !important;
}
.task-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  border-top: 1px solid var(--home-line);
  padding-top: 18px;
  margin-top: 22px;
}
.task-bottom p {
  font-size: 12px;
  color: var(--home-muted);
  line-height: 1.9;
  flex: 1;
}
.primary-button {
  border: 1px solid var(--home-accent);
  border-radius: 6px;
  background: var(--home-accent);
  color: #fff;
  min-height: 42px;
  padding: 10px 17px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-shrink: 0;
  font-size: 12px !important;
}
.primary-button:hover:not(:disabled) {
  filter: brightness(1.1);
}
.reminder {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  width: fit-content;
  max-width: 100%;
  min-height: 38px;
  margin-top: 16px;
  padding: 8px 12px;
  border: 0;
  border-radius: 6px;
  background: var(--home-soft);
  color: var(--home-accent);
  text-align: left;
  font-size: 11px !important;
}
.reminder > span,
.reminder > b {
  display: flex;
  align-items: center;
  gap: 8px;
}
.reminder > span {
  line-height: 1.8;
}
.reminder > b {
  font-size: 10px;
  font-weight: 500;
  flex-shrink: 0;
}
.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 24px 17px;
}
.panel-heading h2 {
  font-size: 16px;
  font-weight: 600;
}
.panel-heading > span {
  font-size: 11px;
  color: var(--home-muted);
}
.text-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--home-muted);
  font-size: 11px !important;
  min-height: 24px;
}
.text-button:hover {
  color: var(--home-accent);
}
.shortcut-panel {
  display: flex;
  flex-direction: column;
}
.shortcut-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  align-content: center;
  padding: 0 16px 17px;
}
.shortcut {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--home-ink);
  min-height: 103px;
  padding: 12px 4px;
}
.shortcut:hover {
  background: var(--home-soft);
}
.shortcut:hover .shortcut-icon {
  color: var(--home-accent);
}
.shortcut-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 37px;
  height: 37px;
  background: var(--home-soft);
  color: var(--home-muted);
  border-radius: 10px;
  margin-bottom: 10px;
  font-size: 21px;
}
.action-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-danger);
  box-shadow: 0 0 0 2px var(--home-surface);
}
.action-dot--inline {
  position: static;
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
  margin-left: 7px;
  box-shadow: none;
}
.attention-text {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.shortcut > b {
  font-size: 13px;
  font-weight: 500;
}
.shortcut > small {
  font-size: 11px;
  color: var(--home-muted);
  margin-top: 6px;
}
.record-list {
  padding: 0 24px 7px;
}
.record {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 16px 0;
  border: 0;
  border-top: 1px solid var(--home-line);
  background: none;
  color: var(--home-ink);
  text-align: left;
}
.record-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 34px;
  border-radius: 6px;
  background: var(--home-bg);
  color: var(--home-muted);
  flex-shrink: 0;
}
.record-text {
  flex: 1;
  min-width: 0;
}
.record-text > b {
  display: block;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.record-text > small {
  display: block;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--home-muted);
  margin-top: 6px;
}
.record-arrow {
  font-size: 12px;
  color: var(--home-muted);
}
.record:hover .record-text > b {
  color: var(--home-accent);
}
.notice-item {
  display: flex;
  align-items: center;
  gap: 14px;
  border: 0;
  border-top: 1px solid var(--home-line);
  padding: 18px 0;
  margin: 0 24px;
  width: calc(100% - 48px);
  text-align: left;
  background: none;
  color: var(--home-ink);
}
.notice-date {
  flex-shrink: 0;
  min-width: 31px;
  text-align: center;
}
.notice-date > b {
  display: block;
  font-size: 25px;
  font-weight: 400;
  line-height: 1.1;
  font-family: Consolas, monospace;
}
.notice-date > small {
  color: var(--home-muted);
  font-size: 10px;
}
.notice-text {
  min-width: 0;
  flex: 1;
}
.notice-text > b {
  display: block;
  font-size: 12px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-text > small {
  display: block;
  font-size: 11px;
  color: var(--home-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 7px;
}
.unread-dot {
  height: 5px;
  width: 5px;
  border-radius: 50%;
  background: var(--home-amber);
  flex-shrink: 0;
}
.notice-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 24px 19px;
  font-size: 11px;
  color: var(--home-muted);
}
.panel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 190px;
  padding: 24px;
  color: var(--home-muted);
  text-align: center;
  gap: 12px;
  font-size: 13px;
}
.panel-empty > .el-icon {
  font-size: 27px;
  color: var(--home-art);
}
.panel-empty small {
  font-size: 12px;
  line-height: 1.8;
}
.panel-empty .text-button {
  color: var(--home-accent);
}
.chart-legend {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 3px 24px;
  color: var(--home-muted);
  font-size: 11px;
}
.chart-legend > i {
  width: 12px;
  height: 6px;
  border-radius: 2px;
  background: var(--home-art);
}
.chart-legend > span {
  margin-left: auto;
}
.trend-chart {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  min-height: 176px;
  padding: 20px 28px 22px;
}
.chart-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  min-width: 0;
  flex: 1;
  color: var(--home-muted);
  font-size: 11px;
}
.chart-day > i {
  width: 23px;
  max-width: 100%;
  border-radius: 4px 4px 0 0;
  background: var(--home-art);
}
.chart-day > small {
  font-size: 10px;
}
.statistics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 20px 0;
  margin-top: 24px;
  border-top: 1px solid var(--home-line);
  border-bottom: 1px solid var(--home-line);
}
.stat {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 7px 16px;
  padding: 0 23px;
  background: none;
  border: 0;
  border-right: 1px solid var(--home-line);
  text-align: left;
  color: var(--home-ink);
}
.stat:last-child {
  border-right: 0;
}
.stat > span {
  font-size: 12px;
  color: var(--home-muted);
  align-self: center;
}
.stat > strong {
  grid-column: 2;
  grid-row: 1 / 3;
  align-self: center;
  font-size: 31px;
  line-height: 1.2;
  font-weight: 400;
  font-family: Consolas, monospace;
}
.stat > small {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10px;
  color: var(--home-muted);
}
.stat:hover:not(:disabled) > strong {
  color: var(--home-accent);
}
.home-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 22px;
  font-size: 11px;
  color: var(--home-muted);
}
.notice-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  width: 100%;
  padding: 17px 0;
  border: 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: none;
  text-align: left;
  color: var(--el-text-color-primary);
}
.notice-list-row span {
  flex: 1;
}
.notice-list-row small,
.notice-list-tip,
.notice-list-empty {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.notice-list-tip {
  margin-top: 20px;
}
html.dark .campus-home {
  --home-bg: var(--el-bg-color-page);
  --home-surface: var(--el-bg-color-overlay);
  --home-ink: #e7e9ed;
  --home-muted: #a8adb8;
  --home-line: #343942;
  --home-accent: #a9bed6;
  --home-soft: #252d37;
  --home-art: #8293a8;
  --home-amber: #edc47e;
  --home-amber-bg: #3a3021;
  --home-success: #8bd1ac;
  --home-success-bg: #24352b;
}
html.dark .primary-button {
  background: #385573;
  border-color: #385573;
  color: #fff;
}
@media (min-width: 1800px) {
  .campus-home {
    padding-top: 32px;
  }
}
@media (max-width: 1150px) {
  .campus-home {
    padding: 24px;
  }
  .home-grid {
    grid-template-columns: minmax(0, 1.55fr) minmax(260px, 1fr);
    gap: 17px;
  }
  .welcome {
    grid-template-columns: minmax(0, 1.2fr) minmax(250px, 1fr);
    gap: 15px;
  }
  .welcome h1 {
    font-size: 26px;
  }
  .welcome-art {
    padding-right: 70px;
  }
  .welcome-art:before {
    left: 0;
    right: 70px;
  }
  .art-label {
    left: 20px;
    font-size: 9px;
  }
  .welcome-date {
    padding-left: 12px;
  }
  .welcome-date > b {
    font-size: 38px;
  }
  .task-card {
    padding: 22px;
  }
  .task-card h2 {
    font-size: 23px;
  }
  .task-resource strong {
    font-size: 21px;
  }
  .task-bottom {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }
  .task-bottom > .primary-button {
    align-self: flex-end;
  }
  .panel-heading {
    padding-left: 20px;
    padding-right: 20px;
  }
  .reminder {
    gap: 12px;
    flex-wrap: wrap;
  }
  .shortcut > small {
    font-size: 10px;
  }
  .stat {
    padding: 0 17px;
    gap: 6px 10px;
  }
  .stat > strong {
    font-size: 28px;
  }
  .record-arrow {
    display: none;
  }
  .record-list {
    padding-left: 20px;
    padding-right: 20px;
  }
  .record {
    gap: 9px;
  }
  .record-text > b {
    font-size: 12px;
  }
  .record-text > small {
    font-size: 10px;
  }
  .badge {
    font-size: 10px;
  }
}
@media (max-width: 700px) {
  .campus-home {
    padding: 20px 16px;
  }
  .welcome {
    display: block;
    position: relative;
    min-height: 165px;
    overflow: hidden;
    padding: 3px 0 16px;
  }
  .welcome-copy {
    position: relative;
    z-index: 1;
  }
  .study-doodle {
    display: none;
  }
  .welcome-kicker {
    font-size: 9px;
    gap: 11px;
  }
  .welcome-name {
    font-size: 12px;
    margin-top: 12px !important;
  }
  .welcome h1 {
    font-size: 25px;
    max-width: 300px;
    margin: 7px 0;
  }
  .welcome-subtitle {
    max-width: 220px;
    font-size: 11px;
    line-height: 1.9;
  }
  .welcome-art {
    position: absolute;
    right: -46px;
    bottom: -15px;
    width: 220px;
    height: 135px;
    opacity: 0.3;
    padding: 0;
  }
  .welcome-art:before {
    left: 15px;
    right: 5px;
    top: 10px;
  }
  .welcome-art :deep(svg) {
    height: 110px;
  }
  .welcome-date,
  .art-label {
    display: none;
  }
  .home-tools {
    font-size: 10px;
    min-height: 58px;
  }
  .home-tools > span > span {
    display: none;
  }
  .home-tools .el-button {
    height: 36px;
  }
  .home-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .task-card {
    padding: 22px 20px;
  }
  .task-top > span:first-child {
    font-size: 11px;
  }
  .task-card h2 {
    font-size: 23px;
    line-height: 1.5;
  }
  .task-resource strong {
    font-size: 24px;
  }
  .task-resource > span {
    font-size: 11px;
  }
  .task-time {
    font-size: 11px;
    align-items: flex-start;
  }
  .task-time > .el-icon {
    margin-top: 4px;
  }
  .task-bottom > .primary-button {
    width: 100%;
    min-height: 44px;
  }
  .reminder {
    min-height: 44px;
    padding: 9px 10px;
    gap: 8px 12px;
  }
  .reminder > b {
    font-size: 10px;
  }
  .shortcut-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 0 7px 14px;
    gap: 2px;
  }
  .shortcut {
    min-height: 91px;
    padding: 10px 0;
  }
  .shortcut > b {
    font-size: 12px;
  }
  .shortcut > small {
    display: none;
  }
  .shortcut-icon {
    width: 33px;
    height: 33px;
    font-size: 20px;
  }
  .panel-heading {
    padding: 19px 20px 14px;
  }
  .panel-heading h2 {
    font-size: 16px;
  }
  .text-button {
    min-height: 32px;
  }
  .notice-item {
    margin: 0 20px;
    width: calc(100% - 40px);
  }
  .notice-text > b {
    font-size: 12px;
  }
  .notice-text > small {
    font-size: 11px;
  }
  .statistics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 0;
    padding: 22px 0;
  }
  .stat {
    padding: 0 18px;
    min-height: 44px;
  }
  .stat:nth-child(2) {
    border: 0;
  }
  .stat > strong {
    font-size: 29px;
  }
  .stat > span {
    font-size: 12px;
  }
  .home-footer {
    font-size: 10px;
    line-height: 1.8;
    align-items: flex-start;
  }
  .home-footer > span:last-child {
    text-align: right;
    max-width: 140px;
  }
  .load-warning {
    flex-wrap: wrap;
    line-height: 1.8;
  }
  .notice-list-row {
    gap: 12px;
  }
  .trend-chart {
    gap: 7px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .campus-home * {
    transition: none !important;
    animation: none !important;
  }
}
</style>
