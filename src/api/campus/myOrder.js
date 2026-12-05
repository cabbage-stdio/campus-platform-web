import request from "@/utils/request";

export {
  addOrder as createRepairOrder,
  getOrder as getMyOrder,
  updateOrder as updateMyOrder,
} from "./order";

// 由后端根据登录用户过滤，前端不传 reporterId。
export function listMyOrders(params) {
  return request({ url: "/campus/order/my/list", method: "get", params });
}

export function cancelMyOrder(id) {
  return request({ url: `/campus/order/${id}/cancel`, method: "put" });
}

export function confirmMyOrder(id) {
  return request({ url: `/campus/order/${id}/confirm`, method: "put" });
}

export function reopenMyOrder(id, data) {
  return request({ url: `/campus/order/${id}/reopen`, method: "put", data });
}

export function uploadRepairImage(file) {
  const data = new FormData();
  data.append("file", file);
  return request({
    url: "/common/upload",
    method: "post",
    data,
    headers: { "Content-Type": "multipart/form-data", repeatSubmit: false },
  });
}
