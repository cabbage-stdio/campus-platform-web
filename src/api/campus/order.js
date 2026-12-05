import request from "@/utils/request";

// 查询报修工单列表
export function listOrder(query) {
  return request({
    url: "/campus/order/list",
    method: "get",
    params: query,
  });
}

// 查询报修工单详细
export function getOrder(id) {
  return request({
    url: "/campus/order/" + id,
    method: "get",
  });
}

// 新增报修工单
export function addOrder(data) {
  return request({
    url: "/campus/order",
    method: "post",
    data: data,
  });
}

// 修改报修工单
export function updateOrder(data) {
  return request({
    url: "/campus/order",
    method: "put",
    data: data,
  });
}

// 删除报修工单
export function delOrder(id) {
  return request({
    url: "/campus/order/" + id,
    method: "delete",
  });
}

// 查询可派单的维修人员。
export function listTechnicians() {
  return request({
    url: "/campus/order/technicians",
    method: "get",
  });
}

// 派单，后端记录派单人和派单时间。
export function dispatchOrder(id, assigneeId) {
  return request({
    url: "/campus/order/" + id + "/dispatch",
    method: "put",
    data: { assigneeId },
  });
}

// 修改已派单工单的维修人员，后端需实现改派校验和操作日志。
export function reassignOrder(id, assigneeId) {
  return request({
    url: "/campus/order/" + id + "/reassign",
    method: "put",
    data: { assigneeId },
  });
}

// 驳回工单，后端校验状态并保存驳回理由。
export function rejectOrder(id, reason) {
  return request({
    url: "/campus/order/" + id + "/reject",
    method: "put",
    data: { reason },
  });
}
