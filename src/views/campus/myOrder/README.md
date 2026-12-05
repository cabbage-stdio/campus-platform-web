# 我的工单前端对接

菜单管理中添加“我的工单”，上级选“报修管理”，路由地址填 `myOrder`，组件路径填 `campus/myOrder/index`，路由名称填 `MyOrder`。如果上级目录路由是 `repair`，页面地址就是 `/repair/myOrder`。将这个菜单分配给报修用户。

工单接口集中在 `src/api/campus/myOrder.js`，区域列表复用 `src/api/campus/area.js`。我的列表、取消、验收、未修好反馈按下表对接。页面没有用管理员工单列表接口兜底，也没有内置模拟工单。

## 接口

| 功能 | 请求 | 返回或请求体 |
| --- | --- | --- |
| 我的工单 | GET `/campus/order/my/list` | `{code:200,rows:[],total:0}` |
| 工单详情 | GET `/campus/order/{id}` | `{code:200,data:{...}}`，复用现有接口，需校验归属和调整普通用户访问权限 |
| 报修区域选项 | GET `/campus/area/list?pageNum=1&pageSize=1000` | `{code:200,rows:[{id:6,areaName:"图书馆"}],total:1}`，复用现有区域列表接口 |
| 提交报修 | POST `/campus/order` | 见下面的创建参数，需完善现有创建逻辑 |
| 修改报修 | PUT `/campus/order` | `{id,reportedItemName,faultType,areaId,floorNo,locationDetail,contactPhone,description}`，复用现有修改接口 |
| 取消 | PUT `/campus/order/{id}/cancel` | 无请求体，成功返回 `{code:200}` |
| 确认完成 | PUT `/campus/order/{id}/confirm` | 无请求体，成功返回 `{code:200}` |
| 未修好 | PUT `/campus/order/{id}/reopen` | `{reason:"仍然存在的问题",attachments:[]}` |
| 图片上传 | POST `/common/upload` | 已有接口，multipart 参数名 `file` |

列表参数为 `pageNum`、`pageSize`、可选的 `status`、`orderNo`、`reportedItemName`，日期通过 `params[beginCreateTime]`、`params[endCreateTime]` 传递，格式 `yyyy-MM-dd HH:mm:ss`。后端需在查询条件中支持这些筛选。前端不传 `reporterId`，后端必须根据当前登录用户限制数据。

“待确认”标签的红色角标复用我的工单分页接口，额外请求 `status=3&pageNum=1&pageSize=1`，读取响应中的 `total`。数量不受列表当前状态、搜索条件和页码影响，无需新增统计接口。列表刷新及操作成功后会同步刷新角标，为 0 时隐藏，超过 99 显示 `99+`。

区域列表在打开报修表单时加载，失败时可点击重试。现有后端区域列表要求 `campus:area:list` 权限，需按报修用户的使用范围配置查询授权；前端不会自动添加用户权限。

## 提交报修参数

```json
{
  "reportedItemName": "宿舍空调",
  "faultType": "字典值",
  "areaId": 6,
  "floorNo": 3,
  "locationDetail": "305宿舍，进门左侧",
  "contactPhone": "用户填写的电话",
  "description": "空调持续运行但不制冷",
  "attachments": [
    {
      "attachmentType": "0",
      "fileName": "故障照片.jpg",
      "fileUrl": "upload/2026-11-24/对象名称.jpg",
      "fileSize": 120000,
      "mimeType": "image/jpeg",
      "sortOrder": 0
    }
  ]
}
```

建议使用创建 DTO 接收这些业务字段，由后端填写报修人、工单编号、初始状态、创建人和时间。在同一事务中保存工单、附件和提交日志。已上传文件关联失败时前端保留表单供重试；关闭表单前已上传而未关联的 OSS 对象，可以由后端后续定期清理。

附件 `fileUrl` 提交的是 OSS 对象键。上传响应的 `url` 用于本次表单预览。详情返回 `reportImages`、`repairImages`、`feedbackImages` 数组时，应提供完整可访问的 HTTP(S) 地址（当前使用 OSS 公共读地址）。`reportImages` 为原始报修照片；`repairImages` 为最近一次维修提交的照片；`feedbackImages` 为最近一次反馈的照片，后两者须由后端按各自日志的 `logId` 筛选。没有照片返回 `[]`，不能拿旧一轮照片补齐。旧接口的 `attachments` 仅在没有对应报修/维修数组时作为兼容来源，反馈照片不使用这个兜底，避免混入历史图片。

## 返修与反馈展示

管理员工单页和我的工单页使用同一个 `RepairOrderFeedback` 组件，不额外请求详情或日志接口。

| 字段 | 类型 | 用途 |
| --- | --- | --- |
| `reworkPending` | Boolean | 列表和详情返回；为 true 且状态为 1/2 时显示“返修待接单”/“返修中” |
| `feedbackReason` | String/null | 详情中的最近一次未修好原因 |
| `feedbackTime` | String/null | 详情中的最近一次反馈时间 |
| `feedbackImages` | String[] | 详情中的最近一次反馈图片地址 |

无反馈时返回 false/null/null/[]。缺少这些字段的旧响应仍可展示原有详情，但前端不能自行推断是否返修。再次提交维修后标记变为 false，反馈原因、时间和照片保留，详情仍展示“最近一次未修好反馈”。反馈无照片时显示文字提示，不复制原始照片。返修期间保留的维修结果标注为上次记录，避免误认为本轮已经修好。

后台通过操作日志判断是否存在尚未再次提交维修结果的反馈。改派不清除此标记，状态变成 1 时前端显示“返修待接单”。前端不推断日志、不新增状态、不修改数据库。

目前展示最近一次反馈和最近一次维修记录，不包含每一轮的历史记录列表。后续完整历史展示需要后端另外返回按日志分组的记录集合。

## 状态与操作

状态沿用 `0待派单、1待接单、2处理中、3待确认、4已完成、5已取消、6已驳回`。

- 取消只允许状态 0、1，更新为 5。
- 修改只允许状态 0、1，卡片和详情中都有入口。打开时重新查询详情并校验最新状态，复用报修表单回填；失败可重试，保存失败保留内容，成功后按当前筛选与页码刷新列表。
- 确认完成只允许状态 3，更新为 4。
- 反馈未修好只允许状态 3，返回状态 2，由原维修人员继续处理。
- 已取消、已驳回的“重新报修”会复制原文字内容到新表单，不会修改旧工单，也不自动复制照片。
- 详情显示 `assigneeName`、维修电话 `phoneNumber`、驳回原因 `remark`。

以上规则必须由后端再次检查。查询详情、取消、确认完成、未修好反馈都需要校验工单属于当前登录用户；管理员访问按已有管理权限处理。学生端不要通过发放管理员列表/编辑权限来实现这些操作。状态更新建议使用带原状态条件的 SQL，并与流转日志一起放入事务。

修改表单展示并保留原有照片，本次只修改报修信息，不增加或删除照片；请求不包含 `attachments`，后端应保留原附件关联。新建报修仍可上传照片。修改请求也不提交工单编号、状态、报修人、派单人或维修人员等字段。

目前后端 PUT `/campus/order` 仍要求 `campus:order:edit`，需要由后端完善个人修改权限（例如 `campus:order:my:edit`）、本人归属、允许字段和状态 0/1 校验，再让普通用户保存。不要直接给学生分配管理员编辑权限。更新 SQL 需要同时限制 `id`、当前报修人和允许状态，避免编辑期间已经接单仍能保存；后端返回失败时前端保留表单，不会显示保存成功。

## 本次验证范围

已完成前端构建，以及模拟接口下的浏览器交互检查：三列卡片、详情电话、表单校验、真实文件选择后上传并传递附件对象键、取消不提交、未修好反馈失败保留与重试、手机端无横向溢出、深色主题。

仍需使用真实学生账号联调以上后端接口。模拟数据只用于临时检查，不是页面运行时的数据来源。
