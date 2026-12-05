# 维修工作台

页面组件：`campus/technicianOrder/index`。页面只处理分配给当前维修人员的工单，默认显示待接单。桌面使用任务列表与详情并排布局，小屏点击任务后进入详情，可返回列表。

参考：MaintainX 的 To Do 双栏工作视图（https://help.getmaintainx.com/view-and-filter-work-orders），结合校园报修的位置、联系人、返修反馈和图片展示。

## 菜单配置

菜单已在系统管理 → 菜单管理中配置在“报修管理”下：

| 配置 | 值 |
| --- | --- |
| 菜单名称 | 维修工作台 |
| 路由地址 | technicianOrder |
| 组件路径 | campus/technicianOrder/index |
| 路由名称 | TechnicianOrder |
| 权限标识 | campus:order:technician:list |
| 图标 | tool |
| 是否缓存 | 不缓存 |

若报修管理路由为 `repair`，页面地址为 `/repair/technicianOrder`。该菜单下已配置三个按钮权限：查询 `campus:order:technician:query`、接单 `campus:order:technician:accept`、维修提交 `campus:order:technician:commit`，并已分配给维修人员角色。前端提交按钮校验的是 `campus:order:technician:repair`，与数据库中的 `:commit` 不一致，联调前需要统一（改菜单权限或改前端标识）。角色还需具备通用图片上传接口所需权限。不要授予管理员派单、改派、全部工单查询权限来绕过限制。

## 当前后端状态

截至 2026-11-29，后端只实现了列表和详情，且与前端约定仍有差异：

| 接口 | 当前状态 | 需要调整 |
| --- | --- | --- |
| `GET /campus/order/technician/list` | 已存在。权限为 `campus:order:technician:list`；未从登录用户强制设置 `assigneeId`；按 `create_time` 倒序 | 保留 `:list` 与页面菜单一致；强制按当前登录用户过滤；按 `dispatch_time desc, id desc` 排序 |
| `GET /campus/order/{id}` | 已存在。Service 只允许管理员或报修人查看 | 增加“被分配的维修人员本人”判断，保留管理员和报修人规则 |
| `PUT /campus/order/{id}/accept` | 未实现 | 按下方校验实现 |
| `PUT /campus/order/{id}/repair` | 未实现 | 按下方校验实现 |

本次只修改文档，不包含后端实现。下列接口表和校验规则是前端已经按此调用的目标约定。后端补齐前不要按现状上线：列表会返回未按当前维修人员过滤的数据，详情对维修人员会加载失败。

## 接口约定

| 功能 | 请求 | 请求体 / 返回 |
| --- | --- | --- |
| 我的维修任务 | GET `/campus/order/technician/list` | `{code:200,rows:[],total:0}` |
| 任务详情 | GET `/campus/order/{id}` | `{code:200,data:{...}}`，复用现有详情 |
| 接单 | PUT `/campus/order/{id}/accept` | 无请求体，成功返回 `{code:200}` |
| 维修提交 | PUT `/campus/order/{id}/repair` | 见下方 JSON，成功返回 `{code:200}` |
| 上传本次维修照片 | POST `/common/upload` | 复用现有单文件接口，FormData 字段 `file` |

列表参数：`pageNum`、`pageSize`（每页 8 条）、`status`、`orderNo`（完整编号）、`reportedItemName`（模糊搜索）、`faultType`。前端不传 `assigneeId`，后端必须从登录用户取得维修人员 ID，并强制过滤。按派单时间倒序、ID 倒序分页即可。

状态标签上的数量复用列表接口：分别发送状态 1、2、3、4，`pageNum=1&pageSize=1`，读取 `total`，统计不受搜索条件影响。不需要另加统计接口。失败显示“—”，通过顶部刷新重试，不伪造为 0；列表和详情失败均可重试，没有接口时不会回退到管理员列表或模拟数据。

详情沿用现有 VO：`id`、`orderNo`、`status`、`reportedItemName`、`description`、`faultType`、`areaName`、`floorNo`、`locationDetail`、`reporterId`、`reporterName`、`contactPhone`、`dispatchTime`、`acceptTime`、`createTime`、`repairResult`、`repairFinishTime`、`completedTime`、`remark`、`reportImages`、`repairImages`，以及 `reworkPending`、`feedbackReason`、`feedbackTime`、`feedbackImages`。

图片返回完整可访问 URL。原始报修、最近一次反馈、最近一次维修结果分区显示，反馈及维修照片须由后端按各自最近一次日志筛选，不把所有轮次混在一起。首次处理和返修都填写新的说明，只提交本次新上传的图片。

```json
{
  "repairResult": "更换损坏的电源接头，通电测试后设备运行正常。",
  "attachments": [
    {
      "attachmentType": "1",
      "fileName": "维修完成.jpg",
      "fileUrl": "upload/2026-11-29/example.jpg",
      "fileSize": 120000,
      "mimeType": "image/jpeg",
      "sortOrder": 0
    }
  ]
}
```

前端要求说明去除首尾空格后 1～2000 字，照片选填，每次最多 5 张 JPG/PNG，每张不超过 5MB。附件 `fileUrl` 为上传接口返回的对象键（响应 `fileName`），不提交预览 URL、维修人员 ID 或状态。

## 后端必须配合的校验

- 详情 Controller 允许 `campus:order:technician:query`，Service 同时判断当前用户确实是该工单的 `assigneeId`。管理员和报修人的现有规则继续保留。
- 接单权限 `campus:order:technician:accept`：仅本人被分配的状态 1 工单可接单，条件更新 `1 → 2`，记录接单时间和 ACCEPT 日志。
- 提交权限 `campus:order:technician:repair`（当前菜单里是 `campus:order:technician:commit`，需先统一）：仅本人被分配的状态 2 工单可提交，条件更新 `2 → 3`，保存维修结果与时间，新增 REPAIR 日志，本次附件由后端固定为类型 1 并关联该日志。
- 状态更新、日志和附件放在同一个事务中。影响行数不为 1 时失败，防止接单/提交期间管理员改派。图片数量、类型、大小和上传归属由后端再校验。
- 学生反馈未修好由后端改为状态 2，沿用原维修人员。状态 1/2 且 `reworkPending=true` 时显示返修标签；状态 3/4 只读，保留反馈内容。

## 页面行为

接单前二次确认，取消不发送 PUT；成功后切换“处理中”并查看刚接下的工单。提交结果前二次确认，上传未完成时不能提交。失败保留文本和照片，成功清空并刷新列表、统计。不将点击列表、查看详情当作接单或维修提交。

更换任务、切换筛选、翻页、刷新、离开路由时，未提交的说明和照片会触发放弃确认。请求和上传期间阻止切换，详情请求带序号避免快速点击时被旧响应覆盖。浏览器关闭时使用原生未保存提示。草稿仅保留在当前页面内，放弃表单不会自动删除 OSS 对象，未关联文件的清理仍由后端处理。

此版本提供最近一次维修与反馈，不包括完整历次流转时间线，也不提供维修人员自行派单、改派或删除工单的功能。

## 验证

已使用临时模拟接口在浏览器中验证：双栏布局、接单确认与取消、空结果校验、选择文件上传及附件参数、提交失败后保留内容并重试、切换任务时放弃确认、旧详情响应不会覆盖新任务、已完成只读、查询空结果、列表/详情失败重试、390px 手机端无横向溢出和深色主题。临时数据及预览入口已移除。

这些验证不替代真实后端联调。接口实现后仍需用维修人员账号验证数据归属、角色权限、状态条件更新和实际 OSS 上传。
