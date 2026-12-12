# 校园资源预约与运维平台 · 前端

面向学生、教师、管理员和维修人员的校园服务界面，覆盖图书馆座位预约、时段签到签退、报修与维修流转。基于 RuoYi-Vue 扩展，使用同一套布局，按权限展示不同角色的待办和快捷入口。

[后端仓库](https://github.com/cabbage-stdio/campus-platform-server) · [接口接入说明](docs/API.md) · [完整业务接口](https://github.com/cabbage-stdio/campus-platform-server/blob/springboot3/docs/API.md)

## 页面与功能

| 页面 | 主要能力 |
| --- | --- |
| 共用首页 | 按权限展示待办、快捷入口、最近记录、公告和业务概况；管理员有近七日报修趋势 |
| 座位预约 | 按日期、区域、楼层和时段查看座位，提交预约 |
| 我的预约 | 按时段展示记录、签到截止、签到、提前签退、整单取消 |
| 我的报修 | 提交、修改、取消、确认完成、反馈未修好，查看图片和操作时间线 |
| 管理工单 | 查询、派单、改派、驳回、导出和查看处理过程 |
| 维修工作台 | 受派任务、接单、提交维修结果、查看返修和历次维修 |
| [工单统计与预约统计](src/views/campus/statistics/README.md) | 按创建日期筛选，展示日、月、年趋势及当前状态分布，支持展开明细和分页 |
| 基础管理 | 区域、座位、设备、型号及若依用户角色菜单等管理页面 |

统计页调用 `/campus/statistics/orders` 和 `/campus/statistics/bookings`，默认显示最近 30 天。首页的近七日报修趋势仍使用工单列表接口。

页面可见性由数据库菜单和接口权限决定。部署统计页后，按[后端配置说明](https://github.com/cabbage-stdio/campus-platform-server/blob/springboot3/docs/SETUP.md)添加菜单。两页共用 `campus:statistics:query`，仅向获准查看全校数据的管理角色开放。

## 架构

![校园平台前端请求架构](docs/architecture.svg)

[查看可编辑的 Mermaid 源文件](docs/architecture.mmd)。架构图以 SVG 直接展示，无需在线图表渲染。

```text
src/views/index.vue            共用角色首页
src/views/home/                首页逻辑与校园线稿组件
src/views/campus/              预约、报修、工单与基础资料页面
src/api/campus/                校园业务 API 封装
src/components/RepairOrder*/   工单状态、进度与时间线组件
src/utils/seatBooking.js       预约时间、状态和操作按钮规则
src/utils/campusStatistics.js  统计日期范围换算、趋势补零和响应处理
src/utils/repairOrderTimeline.js  多轮维修日志排序与筛选
src/utils/request.js           请求、认证及错误处理
src/router/、src/store/        路由、登录和权限状态
docs/                         接口接入与截图
```

技术栈：Vue 3.5.26、Vite 6.4.1、Element Plus 2.13.1、Pinia 3、Vue Router 4、Axios、ECharts。具体版本见 [package.json](package.json)。

## 启动步骤

1. 准备 Node.js 和包管理器。本次验证环境为 Node.js 24.15.0、npm 11.12.1；依赖要求以实际安装结果为准。
2. 克隆项目并安装依赖：

   ```powershell
   git clone https://github.com/cabbage-stdio/campus-platform-web.git
   cd campus-platform-web
   npm install
   ```

   仓库保留 `pnpm-lock.yaml`，也可按该锁文件使用 pnpm。仓库没有可供新环境直接使用的 npm 锁文件，因此这里不使用 `npm ci`。

3. 先按[后端启动说明](https://github.com/cabbage-stdio/campus-platform-server/blob/springboot3/docs/SETUP.md)启动后端，默认 `http://localhost:8080`。后端需有实际业务表、角色菜单及附件配置；本仓库不内置默认演示账号。
4. 检查配置：

   | 文件 | 配置 |
   | --- | --- |
   | `.env.development` | 开发接口前缀 `/dev-api` |
   | `.env.production` | 生产接口前缀 `/prod-api` |
   | `vite.config.js` | 后端目标 `http://localhost:8080`，开发端口 `80` |

5. 启动开发服务：

   ```powershell
   npm run dev
   ```

   访问终端实际显示的地址，默认 [http://localhost:80](http://localhost:80)。若 80 被占用，可用 `npm run dev -- --port 5173`。修改后端地址时同步检查 Vite 代理。

## 构建与部署

```powershell
npm run build:prod
```

产物在 `dist/`。生产环境由 Web 服务器托管，并将 `/prod-api/` 转发到后端，去掉该前缀；开发代理不会随构建产物部署。Vue Router 使用 history 路由，需将页面路径回退到 `index.html`。

Nginx 最小示例，域名、静态目录和后端地址按环境替换：

```nginx
server {
    listen 80;
    server_name your-domain.example;
    root /srv/campus-platform-web/dist;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /prod-api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

正式环境另行配置 HTTPS 和与上传需求匹配的请求体大小限制。`npm run preview` 仅用于查看构建结果，不提供完整的生产 API 反向代理。

## 截图

下列截图来自 2026-12-08 的隔离浏览器页面检查，使用项目组件及演示数据。人物、业务数量和时间是测试样例，不代表当前真实业务数据或全链路验收；[截图说明](docs/screenshots/README.md)记录来源与限制。

### 管理员首页

![个性化管理员首页，演示数据](docs/screenshots/admin-home.png)

### 学生首页与我的预约

| 学生首页 | 时段签到与预约记录 |
| --- | --- |
| ![学生首页，演示数据](docs/screenshots/student-home.png) | ![本人预约，演示数据](docs/screenshots/my-booking.png) |

### 工单过程与维修工作台

| 工单完整时间线 | 维修工作台 |
| --- | --- |
| ![工单时间线，演示数据](docs/screenshots/repair-timeline.png) | ![维修工作台，演示数据](docs/screenshots/technician-workbench.png) |

## 接口文档

[本仓库接入说明](docs/API.md)包含请求响应、认证、分页、上传及常用 API 映射；字段与权限详见[后端业务接口文档](https://github.com/cabbage-stdio/campus-platform-server/blob/springboot3/docs/API.md)。后端启动后可访问 [Swagger UI](http://localhost:8080/swagger-ui/index.html)，选择 `campus` 分组。

## 验证与已知边界

```powershell
node --test src/utils/seatBooking.test.js src/utils/repairOrderTimeline.test.js src/utils/campusStatistics.test.js
npm run build:prod
```

当前没有 `npm test` 或 `npm run lint` 脚本。工具测试覆盖预约时间边界、状态展示、多轮日志排序、统计日期换算和趋势补零。真实角色权限、并发预约、附件访问及定时处理仍需在后端环境联调。完整业务初始化包、区域数据范围和部分取消／缓存边界见后端文档。

## 开源来源

基于 [RuoYi-Vue](https://gitee.com/y_project/RuoYi-Vue) 扩展，保留原作者版权与框架资源。许可见 [LICENSE](LICENSE)。
