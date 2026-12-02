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
> 右上/下方可以随时「修改目标」。其余页面（计划列表、任务管理等）留给你自己设计。

> 首次 `prisma generate` 需要联网下载引擎；如果报 `ECONNRESET`，重跑一次即可。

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
  schema.prisma        # 数据模型：Plan / Task / Goal
  seed.ts              # 示例数据
  migrations/          # 迁移记录（需提交到 git）
src/
  app/
    layout.tsx         # 最小根布局（可自由改写）
    page.tsx           # 首页：展示「最大的目标」（无目标时弹出引导）
    globals.css        # Tailwind 入口 + 引导动画 keyframes
    api/
      health/route.ts          # GET  健康检查
      goal/route.ts            # GET  读取目标 / PUT 保存 / DELETE 清空
      plans/route.ts           # GET  列表 / POST 创建
      plans/[id]/route.ts      # GET / PATCH / DELETE
      plans/[id]/tasks/route.ts# GET / POST 任务
      tasks/[id]/route.ts      # PATCH / DELETE 任务
  components/
    goal-home.tsx      # 首页目标展示 + 触发弹窗（客户端组件）
    goal-dialog.tsx    # 首次引导 / 修改目标的弹窗与动画
  lib/
    prisma.ts          # PrismaClient 单例
    validation.ts      # Zod 校验规则
    api.ts             # 统一响应与错误处理
    constants.ts       # 分类/状态/进度工具
    format.ts          # 日期格式化
    client.ts          # 前端 fetch 封装（可直接复用）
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

创建计划示例：

```bash
curl -X POST http://localhost:3000/api/plans \
  -H "Content-Type: application/json" \
  -d '{"title":"每天读 20 页书","category":"study","targetDate":"2026-12-31",
       "tasks":[{"title":"读《活着》第 1-20 页"},{"title":"写 100 字读书笔记"}]}'
```

## 数据模型

- `Plan`：标题、说明、分类（study/sport/hobby/life）、状态（active/done/archived）、目标日期
- `Task`：标题、是否完成、截止日期、排序位置，属于某个 `Plan`（删除计划时级联删除）

SQLite 不支持枚举，分类与状态用字符串存储，由 `src/lib/validation.ts` 的 Zod 枚举约束。

## 部署注意

- `prisma/dev.db` 是本地开发库，已被 `.gitignore` 忽略；部署时请配置真实的 `DATABASE_URL`。
- SQLite 适合单机/小规模；上线多实例时把 `schema.prisma` 的 `provider` 换成 `postgresql` 或 `mysql` 并重新迁移。
