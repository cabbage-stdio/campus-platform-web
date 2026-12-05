import request from "@/utils/request";
export { getOrder as getTechnicianOrder } from "./order";

// 待后端实现：按登录用户过滤 assigneeId，不能直接使用管理员列表接口。
export function listTechnicianOrders(params, config = {}) {
  return request({
    url: "/campus/order/technician/list",
    method: "get",
    params,
    ...config,
  });
}

export function acceptTechnicianOrder(id) {
  return request({ url: `/campus/order/${id}/accept`, method: "put" });
}

export function submitRepairResult(id, data) {
  return request({ url: `/campus/order/${id}/repair`, method: "put", data });
}
