import { isRework } from "@/utils/repairOrder";

const states = [
  ["待派单", "warning", "已收到报修，等待安排维修人员", 0],
  ["待接单", "primary", "已安排维修人员，请耐心等待接单", 1],
  ["处理中", "primary", "维修人员正在处理你的报修", 2],
  ["待确认", "warning", "维修已提交，请检查后确认是否修好", 3],
  ["已完成", "success", "本次报修已完成", 4],
  ["已取消", "info", "本次报修已取消", -1],
  ["已驳回", "danger", "请查看驳回原因，补充后重新报修", -1],
];

export const orderStates = states.map(([label], index) => ({
  label,
  value: String(index)
}));

export function stateOf(order) {
  const [label, color, hint, step] = states[String(order?.status)] || ["未知状态", "info", "请查看工单详情", -
    1];
  return {
    label,
    color,
    hint: isRework(order)
      ? String(order.status) === "1"
        ? "未修好反馈已提交，等待改派后的维修人员接单"
        : "未修好反馈已提交，维修人员将继续处理"
      : hint,
    step
  };
}

export function canCancel(order) {
  return ["0", "1"].includes(String(order?.status));
}

export function canEdit(order) {
  return ["0", "1"].includes(String(order?.status));
}

export function canConfirm(order) {
  return String(order?.status) === "3";
}

export function orderLocation(order) {
  const floor = order.floorNo == null ? "" : Number(order.floorNo) === 0 ? "室外" :
    `${order.floorNo} 楼`;
  return [order.areaName, floor, order.locationDetail].filter(Boolean).join(" · ") || "未填写位置";
}

const formatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function orderTime(value) {
  if (!value) return "—";
  if (typeof value === "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (match && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return `${match[1]} ${match[2]}`;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : formatter.format(date);
}

export function imageUrl(value) {
  if (typeof value !== "string") return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/profile/")) return import.meta.env.VITE_APP_BASE_API + value;
  if (value.startsWith("/")) return value;
  return "";
}

// 兼容现有 VO 的图片数组，以及后续返回的附件对象数组。
export function orderImages(order, type) {
  const field = type === "0" ? "reportImages" : type === "1" ? "repairImages" : "feedbackImages";
  const hasImages = Array.isArray(order?.[field]);
  const items = hasImages ? order[field] : [];
  // 已返回分组数组（包括空数组）时，不再混入历史附件；反馈必须按日志分组返回。
  const attachments = !hasImages && type !== "2" && Array.isArray(order?.attachments) ?
    order.attachments.filter(item => item && String(item.attachmentType) === type) : [];
  return [...new Set([...items, ...attachments].filter(Boolean).map(item => {
    return imageUrl(typeof item === "string" ? item : item.url || item.fileUrl);
  }).filter(Boolean))];
}

export function attachmentPayload(files, type = "0") {
  return files.map((file, index) => ({
    attachmentType: type,
    fileName: file.fileName,
    fileUrl: file.fileUrl,
    fileSize: file.fileSize,
    mimeType: file.mimeType,
    sortOrder: index,
  }));
}
