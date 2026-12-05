# 我的预约

独立菜单组件 `campus/myBooking/index`，路由名 `MyBooking`。按已选 B 方案实现，保留项目统一侧栏与顶栏；学生预约页面只保留选座和提交预约。

## 菜单配置

执行后端仓库 `sql/seat_booking_my_menu.sql`。脚本将现有 `campus:booking:my` 权限记录提升为“预约管理”下的“我的预约”页面，路径 `myBooking`，组件 `campus/myBooking/index`，同时移动取消、签到、签退按钮权限，保留菜单 ID 和角色关联。重复执行不会创建重复菜单。登录中的用户应重新登录以刷新菜单及权限。

## 接口约定与当前限制

- `GET /campus/booking/my?pageNum=1&pageSize=6`：继续按预约单分页；页面展开本页时段，状态筛选和数量均只针对当前页，不声称是全部预约统计。
- `PUT /campus/booking/items/{itemId}/check-in`：签到，权限 `campus:booking:checkIn`。
- `PUT /campus/booking/items/{itemId}/check-out`：签退，沿用数据库既有权限 `campus:booking:checkout`。
- `PUT /campus/booking/{id}/cancel`：保留整单取消；要求服务端 `canCancel=true` 且本单所有时段尚未开始。后端也需实施同样的开始时间约束。

页面需要每条 `items[]` 返回：`id`、`slotNo`、`startTime`、`endTime`、`status`（0 待签到、1 使用中、2 已结束、3 已超时）、`checkinDeadline`、`checkinTime`、`checkoutTime`、`finishReason`。结束原因约定 `EARLY_CHECKOUT` / `NORMAL_END` / `CANCEL` / `LEGACY_END`。

当前后端 `SeatBookingItem` 和 Mapper 尚未返回签到字段，签到 Service 仍返回 0，未找到签退接口。本次没有修改这些后端实现。旧记录只按已取消、时段已结束处理；其他记录显示“记录待更新”，并禁用签到，不推断它已签到或爽约。后端补齐约定字段和接口后，四态显示与操作自动启用；页面只在请求成功后提示成功，再重新查询，不进行本地伪状态更新。

签到截止时刻允许签到，但时段结束时刻不允许；提前签退是用户提前离开时主动释放当前时段座位，供其他人重新预约；继续使用时无需提前签退。提前签退要求处于使用中，且 `时段开始时间 <= 当前时间 < 时段结束时间 - 20 分钟`。最后 20 分钟禁止签退，到期自动结束。例如 10:00—14:00 的时段，13:40 前可签退，13:40 起不可签退。确认弹窗提交前会重新校验时间，不能通过提前打开弹窗绕过截止限制。每 30 秒刷新一次服务端结果，切换回页面时重新查询，离开页面清理定时器。错误记录独立展示，可重试。地点只显示接口提供的 `areaName` / `floorNo`，不根据座位编号编造图书馆楼层。
