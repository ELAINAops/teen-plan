# TEEN PLAN

面向青少年的目标与计划管理网站：创建计划、拆解任务、每天勾一点，用进度条看见自己的坚持。

- 前端：Next.js 16（App Router / React 19 / Server Components）+ Tailwind CSS 4
- 后端：Next.js Route Handlers（REST API）+ Zod 校验
- 数据库：SQLite + Prisma 6

## 快速开始

```bash
# 1. 安装依赖（会顺带执行 prisma generate）
npm install

# 2. 配置环境变量
#    已有 .env 时跳过；否则复制 .env.example 为 .env
#    DATABASE_URL="file:./dev.db"

# 3. 建库、迁移并生成 Prisma Client
npm run db:migrate

# 4. 写入示例数据（可选）
npm run db:seed

# 5. 启动开发服务器
npm run dev
```

打开 <http://localhost:3000>。

> 请用 `localhost` 访问（Next 16 开发模式默认拦截来自 `127.0.0.1` 的 dev 资源请求；
> 项目已把两个地址写入 `next.config.ts` 的 `allowedDevOrigins`，两个都能用）。

> 当前首页只有「最大的目标」这一屏：第一次打开是引导动画 + 输入框，保存后目标会一直显示在首页，
> 右上/下方可以随时「修改目标」。下面是课程/计划/忆盒/我四个入口。
>
> 「计划」页是一块深青边框的圆角大框：里面每个计划是一条同尺寸的横条，右侧有垃圾桶（删除前会弹确认框）和箭头；
> 最下面的虚线框「＋ 新建计划」起名即可新建。计划分两种：普通任务计划和财务报表。
> 记一笔时还能选**备注**：收入有 生活费 / 助学贷款 / 兼职收入 / 亲友送礼；支出按 食物 / 衣物 / 住房 / 通勤 / 学业 / 数码 / 娱乐训练
> 七大类分组（如「食物类 → 早午晚餐」）。预设都在 `src/lib/finance-notes.ts`。
> 备注用自绘的选择面板（不是系统下拉）：分组标题吸顶、选中项深青高亮，最后一行「自定义备注…」可以自己写（40 字以内）；
> 手机上面板从底部弹出（带拖动条，底部留安全区），桌面上居中弹出。收入/支出也换成了同风格的分段按钮（收入深绿、支出玫红）。
> 备注会显示在收支明细里，点开同一笔可以改。
>
> 「财务报表」顶部是 剩余钱财 | 总收入 | 总支出（金额按「分」存，显示两位小数，剩余为负时显示红色），
> 「收支明细」右上角的 ＋ 记一笔：第一行左边选收入/支出、右边填金额；第二行是 年 / 月 / 日 三个小格子（默认今天，可直接输入），
> 右边的日历按钮可以一次改完年月日。确定后收入加到总收入、支出加到总支出，剩余 = 收入 − 支出，明细里金额右边显示 `2026/12/09` 这样的日期。
> 点明细里的任意一笔会打开同一个弹窗，可以改类型、金额和日期（改完自动按日期重新排序）；弹窗左下角的垃圾桶会先问「你确定要删除这笔记录吗？」再删。
> 明细下面是「余额变化」折线图（`src/components/finance-chart.tsx`，纯 SVG，不引第三方图表库）：
> 横轴是日期（按天，没记录的日子沿用前一天余额），纵轴是余额金额；纵轴范围按数据自适应并取整到 1/2/2.5/5 的刻度，
> 余额为负时会出现 0 以下的刻度；只有一笔记录时显示提示，两笔以上才连线。手机上图表可横向滑动，避免字被压小。
>
> 「课程」页是一张课程表：点任意空格子添加课程（名称、周数、节次、教室、老师，每门课自动分配一种颜色），
> 点第一列的节次时间可以用滚轮自定义上下课时间；
> 点已排好的课可以修改或删除；跨节次的课会合并成一个色块。
> 节次默认时间在 `src/lib/periods.ts`；在页面上改过的存进 `PeriodTime` 表，点弹窗里的「恢复默认」会删掉那行、回到默认值。
> 表格最后一行的 ＋ 可以增加节次（12–24 节，总数存 `TimetableSetting` 表）；新加出来的节次默认显示「待设置」，点一下用滚轮选好时间即可。
> 颜色方面：加课时不选颜色就随机给一种，颜色只影响显示，不限制你怎么选。
> 右上角「从教务导入」不需要在网站里填学号密码：点「打开教务系统」会在新标签页打开学校的教务系统，
> 你自己登录（学校统一身份认证，验证码也在那边填），进「课表查询」后按 Ctrl+S 存成网页（或 Ctrl+U 复制源码），
> 回到弹窗选这个文件（或粘贴源码）即可导入。
> 导入是「覆盖式」的：导入的课表里某个格子上有课，就会顶掉原来那格的课（沿用原来的颜色）；
> 导入的课表里空着的格子保持原样，不会把你已经排好的课清空。
> 如果某门课跨多节（比如 2–3 节），它会覆盖这个范围内原有的所有课。
>
> 课程表页顶部是一条 App 风格的栏：`‹ 第 N 周 [今天] ›`，右边三个圆形按钮——**＋ 添加课程**（弹窗里可以选星期和节次，
> 默认落在今天第一个空节次）、**导入课表**（网页/html 文件；里面也带「打开教务系统」的入口）、
> **⋯ 设置**（视图切换 / 跳到某天 / 学期第一周 / 回到本周）。
> 表格第一行就是日期条：星期几 + 几号，今天用深色胶囊标出；手机上 7 列会压缩到一屏内（文字自动换行），
> 桌面端自动放宽，两端都不需要横向滚动。
>
> 课程表页有两个视图：
> - **周视图**：默认显示今天所在的一周，`‹ ›` 逐周翻、日期框直接跳到某天、「回到本周」一键回来；
>   表头第二行是这一周每天的日期，今天所在的那一列会整列高亮（表头有「今天」角标，整列外框加粗、列内横线不变）。
>   设置过「开学第一周的周一」（存 `TimetableSetting.termStart`）后，
>   会按 `周数` 过滤掉这一周不该上的课（比如「3-15 周」「单周」），并显示「另有 N 门课不在这一周」。
> - **日历**：按月份看整月，每天格子里列出当天课程（手机上是彩色小点），点某天在下方看当天的
>   节次、教室、老师、周次；可以一直往前/往后翻，过去和未来的课都能查。

> 首次 `prisma generate` 需要联网下载引擎；如果报 `ECONNRESET`，重跑一次即可。

## 部署（放到自己的服务器）

具体步骤见 [DEPLOY.md](./DEPLOY.md)：买一台能跑 Node 的服务器 → 子域名解析 → `bash deploy/setup.sh` → `bash deploy/deploy.sh` → `certbot` 开 HTTPS。

仓库里已经带了部署脚本：

- `deploy/setup.sh`：装 Node 22 / Nginx / systemd 服务（一次性）
- `deploy/deploy.sh`：拉代码 → 装依赖 → 迁移 → 构建 → 重启（每次更新）
- `deploy/nginx.conf`、`deploy/teen-plan.service`：Nginx 反代与开机自启配置

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发服务器（Turbopack） |
| `npm run build` | 生产构建 |
| `npm run start` | 运行生产构建 |
| `npm run lint` | ESLint 检查 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run db:migrate` | 创建/应用数据库迁移 |
| `npm run db:seed` | 写入示例数据（库为空时） |
| `npm run db:studio` | 打开 Prisma Studio 可视化查数据 |
| `npm run db:reset` | 清空数据库并重新迁移 |

## 目录结构

```
prisma/
  schema.prisma        # 数据模型：Plan / Task / Goal / Course
  seed.ts              # 示例数据
  migrations/          # 迁移记录（需提交到 git）
src/
  app/
    layout.tsx         # 最小根布局（可自由改写）
    page.tsx           # 首页：展示「最大的目标」+ 四个入口
    courses/page.tsx   # 课程表页（服务端取课程 → 客户端表格）
    plans|memory|me/   # 计划 / 忆盒 / 我（占位页，待你设计）
    globals.css        # Tailwind 入口 + 引导动画 keyframes
    api/
      health/route.ts          # GET  健康检查
      goal/route.ts            # GET  读取目标 / PUT 保存 / DELETE 清空
      courses/route.ts         # GET  课程列表 / POST 新建（冲突返回 409）
      courses/[id]/route.ts    # GET / PATCH / DELETE 单节课
      courses/import/route.ts  # POST 把解析好的课程批量写进课表
      courses/import/current/route.ts # POST 用浏览器里的登录态读取当前课表
      periods/route.ts         # GET  各节上下课时间（默认值 + 自定义）
      periods/[index]/route.ts # PATCH 改某一节时间 / DELETE 恢复默认
      plans/route.ts           # GET  列表 / POST 创建
      plans/[id]/route.ts      # GET / PATCH / DELETE
      plans/[id]/tasks/route.ts# GET / POST 任务
      tasks/[id]/route.ts      # PATCH / DELETE 任务
    jwglxt/[...path]/route.ts  # 把教务系统 /jwglxt/* 反向代理到本站（用户在里面自己登录）
  components/
    goal-home.tsx      # 首页目标展示 + 四个入口（客户端组件）
    goal-dialog.tsx    # 首次引导 / 修改目标的弹窗与动画
    timetable.tsx      # 课程表：周视图网格 + 周切换/学期设置 + 周视图/日历切换入口
calendar-view.tsx  # 日历视图：整月网格、点日期看当天课程
    add-periods-dialog.tsx  # 增加节次的弹窗
    period-dialog.tsx  # 修改某节上下课时间的弹窗（四个滚轮）
    time-wheel.tsx     # 滚轮选择器组件
    course-dialog.tsx  # 添加/编辑课程弹窗
    import-dialog.tsx  # 从教务导入课表的弹窗（打开教务系统登录 → 读取 → 预览）
  lib/
    prisma.ts          # PrismaClient 单例
    validation.ts      # Zod 校验规则
    api.ts             # 统一响应与错误处理
    periods.ts         # 节次默认时间、总节数常量、星期
    constants.ts       # 分类/状态/进度工具
    format.ts          # 日期格式化
    client.ts          # 前端 fetch 封装（可直接复用）
    course-colors.ts   # 课程色板与旧颜色映射
    jwxt/
      proxy.ts         # 教务系统反向代理（同源化登录页、Cookie 放宽）
      html.ts          # HTML 表格解析（支持 rowspan/colspan）
      parse-schedule.ts# 从课表 HTML 里解析课程
```

## API 一览

所有接口返回 `{ "data": ... }`，出错时返回 `{ "error": { "message": "...", "details": [...] } }`。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 服务与数据库健康检查 |
| GET | `/api/plans?status=active&q=期末` | 计划列表（含任务） |
| POST | `/api/plans` | 创建计划，可同时带 `tasks` |
| GET | `/api/plans/:id` | 计划详情 |
| PATCH | `/api/plans/:id` | 部分更新（标题/状态/日期等） |
| DELETE | `/api/plans/:id` | 删除计划（级联删除任务） |
| GET | `/api/plans/:id/tasks` | 任务列表 |
| POST | `/api/plans/:id/tasks` | 追加任务 |
| PATCH | `/api/tasks/:id` | 勾选完成 / 改标题 / 改日期 |
| DELETE | `/api/tasks/:id` | 删除任务 |
| GET | `/api/courses` | 课程列表（按星期、节次排序） |
| POST | `/api/courses` | 新建课程；与已有课程时间重叠返回 409 |
| PATCH | `/api/courses/:id` | 修改课程（部分字段） |
| DELETE | `/api/courses/:id` | 删除课程 |
| POST | `/api/courses/import/current` | 用浏览器里的登录态读取当前课表，返回解析出的课程（不落库） |
| POST | `/api/courses/import` | 批量写入课程；重叠的课自动跳过 |
| GET | `/api/periods` | `{ count, periods }`：总节数 + 每节上下课时间 |
| PATCH | `/api/periods` | 改总节数，body `{ "count": 15 }`（12–24） |
| PATCH | `/api/periods/:index` | 改某一节时间，body `{ start: "08:30", end: "09:15" }` |
| DELETE | `/api/periods/:index` | 恢复该节默认时间 |

创建计划示例：

```bash
curl -X POST http://localhost:3000/api/plans \
  -H "Content-Type: application/json" \
  -d '{"title":"每天读 20 页书","category":"study","targetDate":"2026-12-31",
       "tasks":[{"title":"读《活着》第 1-20 页"},{"title":"写 100 字读书笔记"}]}'
```

## 数据模型

- `Plan`：标题、说明、分类（study/sport/hobby/life）、状态（active/done/archived）、目标日期
- `Goal`：只有一行（id 固定为 `current`）的「最大目标」文案
- `Course`：课程名、星期（1-7）、起始/结束节次（1-12）、周数、教室、老师、颜色；同一星期内不允许节次重叠
- `PeriodTime`：某一节的自定义上下课时间（分钟数），没改过的节次不建行，读取时回落到默认值
- `TimetableSetting`：单行表，记录课表总节数（默认 12，最多 24）
- `Task`：标题、是否完成、截止日期、排序位置，属于某个 `Plan`（删除计划时级联删除）

SQLite 不支持枚举，分类与状态用字符串存储，由 `src/lib/validation.ts` 的 Zod 枚举约束。

## 部署注意

- `prisma/dev.db` 是本地开发库，已被 `.gitignore` 忽略；部署时请配置真实的 `DATABASE_URL`。
- SQLite 适合单机/小规模；上线多实例时把 `schema.prisma` 的 `provider` 换成 `postgresql` 或 `mysql` 并重新迁移。
