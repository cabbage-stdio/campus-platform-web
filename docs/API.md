# 前端接口接入说明

核对日期：2026-12-12。[后端完整接口、字段与权限](https://github.com/cabbage-stdio/campus-platform-server/blob/springboot3/docs/API.md)为业务契约依据。

## 请求链路

页面通过 `src/api/campus/` 调用 `src/utils/request.js`。封装统一处理 Token、业务响应码、错误提示和重复提交等行为，页面无需重复创建 Axios 实例。

开发时 `/dev-api/campus/booking/my` 经 Vite 转为 `http://localhost:8080/campus/booking/my`；生产时 `/prod-api/` 需要部署服务器代理。接口文档中使用的路径不带这两个前缀。

```js
import { getBookingStatistics } from '@/api/campus/statistics'

const { data } = await getBookingStatistics({
  startDate: '2026-12-01',
  endDate: '2026-12-10',
  granularity: 'AUTO'
})
```

## 响应与身份

```json
{"code":200,"msg":"操作成功","data":{}}
```

```json
{"code":200,"msg":"查询成功","rows":[],"total":0}
```

分页查询传 `pageNum`、`pageSize`，普通详情读取 `data`，分页列表读取 `rows`／`total`。登录返回的 Token 放在后续请求 `Authorization: Bearer <token>` 中，当前封装负责注入。业务错误不能只看 HTTP 状态；提交失败保留用户输入。

登录及权限入口：`POST /login`、`GET /getInfo`、`GET /getRouters`。页面按钮权限必须与后端一致，不能通过自行指定 `userId` 获得其他人的记录。

## 常用 API 映射

| 页面／操作 | 方法与后端路径 |
| --- | --- |
| 座位分布 | `GET /campus/booking/seats` |
| 创建预约 | `POST /campus/booking` |
| 我的预约 | `GET /campus/booking/my` |
| 时段签到 | `PUT /campus/booking/items/{itemId}/check-in` |
| 时段签退 | `PUT /campus/booking/items/{itemId}/check-out` |
| 本人整单取消 | `PUT /campus/booking/{id}/cancel` |
| 管理预约 | `GET /campus/booking/list` |
| 我的报修／管理工单／维修工作台 | `GET /campus/order/my/list`、`/list`、`/technician/list` |
| 工单详情和完整日志 | `GET /campus/order/{id}`，时间线读取 `data.logs` |
| 派单／改派／驳回 | `PUT /campus/order/{id}/dispatch`、`/reassign`、`/reject` |
| 接单／提交维修 | `PUT /campus/order/{id}/accept`、`/repair` |
| 确认完成／未修好反馈 | `PUT /campus/order/{id}/confirm`、`/reopen` |
| 工单统计 | `GET /campus/statistics/orders` |
| 预约统计 | `GET /campus/statistics/bookings` |
| 区域／座位／设备／型号 | `/campus/area`、`/campus/seat`、`/campus/device`、`/campus/model` |

签到签退的 `itemId` 来自预约详情的 `items[].id`，不能传预约主单 ID。`campus:booking:checkIn` 与 `campus:booking:checkout` 的大小写保持现有后端定义。

## 时间与统计

[统计页面](../src/views/campus/statistics/README.md)共用 `campus:statistics:query` 权限。图表和明细读取同一份 `response.data`，按服务端返回的 `granularity` 展示。明细每页 5 条，翻页无需再次请求。

- 业务日期与普通日期时间按北京时间处理，跨日最后时段结束于次日 `00:00`。
- 每个时段独立签到；截止为 `min(结束时间,max(开始时间,下单时间)+20分钟)`；结束前最后 20 分钟禁止提前签退。
- 统计参数 `startDate`、`endDate` 必填，`granularity` 可省略或传 `AUTO/DAY/MONTH/YEAR`，结束日期整天包含。
- 统计按主单创建时间筛选，不按预约使用日期；超时数取 `itemStatusCounts` 中 `status === '3'` 的时段数，不等同于超时人数。
- 趋势与状态数组可能缺少零项，图表根据响应的实际粒度补零，不能把缺失数据伪装成已完成业务。

## 图片上传

`POST /common/upload` 使用 multipart 字段 `file`；`POST /common/uploads` 使用 `files`。上传预览使用返回的临时 `url`，业务附件 `fileUrl` 持久化返回的 `fileName` 对象键。报修／维修／返修每次最多 5 张，后端分别归类。

不要把 Token、签名地址、手机号或 OSS 密钥放入示例、提交文件或截图。不要把用户头像上传与工单图片对象键的处理混为同一流程。

## 调试入口

后端启动后：[Swagger UI](http://localhost:8080/swagger-ui/index.html)，选择 `campus` 分组；[OpenAPI JSON](http://localhost:8080/v3/api-docs/campus)。需要后端包含本次新增分组配置并已重启。
