// 返修是附加标记，不增加新的工单状态。
export function isRework(order) {
  return order?.reworkPending === true && ["1", "2"].includes(String(order.status));
}

export function reworkLabel(order) {
  return String(order?.status) === "1" ? "返修待接单" : "返修中";
}

export function feedbackImages(order) {
  if (!Array.isArray(order?.feedbackImages)) return [];
  // 只读取本次反馈数组，不能混入所有历史附件。
  return [...new Set(order.feedbackImages.filter(
    url => typeof url === "string" && /^https?:\/\//i.test(url)
  ))];
}

export function hasFeedback(order) {
  return Boolean(
    isRework(order) || order?.feedbackTime ||
    (typeof order?.feedbackReason === "string" && order.feedbackReason.trim()) ||
    feedbackImages(order).length
  );
}
