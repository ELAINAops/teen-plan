# TEEN PLAN

面向青少年的目标与计划管理网站：定一个大目标、拆成能做的小事、把做完的收进忆盒。

- 前端：Next.js 16（App Router / React 19）+ Tailwind CSS 4
- 数据层：**纯前端**（IndexedDB，`localStorage` 兜底），没有服务端、没有数据库进程
- 构建：`next build` 静态导出到 `out/`，可以放到任意静态托管，也可以直接封装成 APK
- 校验：Zod（表单侧）
- 启动动画：每次打开页面（网站刷新 / EXE 启动）先播一段居中图标动画——图标从下往上出现，再向左上移动并缩小，同时「TEEN PLAN」从图标右侧滑出，最后淡出露出页面；站内跳转不会重播（`src/components/splash.tsx`，系统开启「减少动画」时自动跳过）

> 这个仓库以前是 Next 服务端 + Prisma + SQLite 的版本；现在已经整体改成纯前端。
> 旧的 `prisma/` 目录只作为数据归档保留，不再参与构建和运行，说明见文末「旧版本」。

## 快速开始

```bash
npm install
npm run dev        # http://localhost:3000
```

> 开发模式请用 `localhost` 打开（Next 16 默认拦截来自 `127.0.0.1` 的 dev 资源；
> `next.config.ts` 的 `allowedDevOrigins` 里已经加了两个地址，两个都能用）。

## 构建与静态预览

```bash
npm run build      # 产物在 out/
npm run preview    # 起一个本地静态服务器：http://127.0.0.1:3100
```

`out/` 里是纯静态文件，路由为 `/`、`/courses`、`/plans`、`/plan`、`/memory`、`/me`。
部署和 APK 打包的完整说明见 [DEPLOY.md](./DEPLOY.md)。

### Windows 桌面版（Electron exe）

`desktop/` 是一个 Electron 外壳，把 `out/` 通过自定义协议 `teenplan://app` 装进窗口（这样 IndexedDB 的源在每次启动都一样，数据不会丢）。

```bash
npm run build                       # 先构建静态站点
cd desktop
npm install                         # 首次需要联网下载 Electron（国内可设 ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/）
npm run start                       # 直接运行（开发预览）
npm run package                     # 打包：根目录 release/TEEN PLAN-win32-x64/TEEN PLAN.exe
```

- 运行 `npm run package` 会先把 `out/` 复制到 `desktop/renderer/`，再用 `@electron/packager` 生成绿色版文件夹；整个 `release/TEEN PLAN-win32-x64` 拷到别的 Windows 电脑就能双击 `TEEN PLAN.exe`。
- 用户数据（IndexedDB）存在 `%APPDATA%\teen-plan-desktop`，卸载/换电脑前在应用内「我 → 导出备份」。
- 可用环境变量：`TEENPLAN_CAPTURE=<png路径>`（启动后截图并退出，用于自动化验证）、`TEENPLAN_ROUTE=/courses`（指定启动路由）、`TEENPLAN_USER_DATA=<目录>`（隔离数据目录）。

### Android APK

`android/` 是一个手写的 Android WebView 壳（不依赖 Gradle / Android Studio）：静态站点全部打进 `assets`，通过拦截 `https://appassets.androidplatform.net/` 提供，保证 localStorage / IndexedDB 的源是固定的（数据保存在应用里）。外链会在系统浏览器打开，返回键优先在 WebView 里后退。

```powershell
npm run build                                        # 先生成 out/
powershell -ExecutionPolicy Bypass -File android\build.ps1   # 产物：release\TEEN PLAN.apk
```

- 需要的 Android SDK 组件：`build-tools` 35（aapt2 / d8 / zipalign / apksigner）和 `platform-35` 的 `android.jar`；脚本默认从 `-Sdk D:\dsh\.artifacts\android-sdk` 查找，可传 `-Sdk <你的 SDK 根目录>`。
- 签名 key 在 `android/keystore/teenplan.keystore`（alias / 口令都是 `teenplan`）；**请备份**，以后发新版本必须用同一把 key，否则只能卸载重装。该目录不进 git。
- 最低 Android 7.0（API 24），targetSdk 34；APK 的数据与浏览器/Windows 版互相独立，换设备请用「我 → 导出备份 / 导入备份」。
- 构建脚本会自动把 `out/` 复制到 `android/app/src/main/assets/`（git 忽略）、把资源/源码复制到英文临时目录再调 SDK 工具（aapt2 不支持含中文的路径）。

## 数据存在哪

- 主存储：**IndexedDB**，数据库 `teen-plan`，对象仓库 `state`，键 `app`（`src/lib/local/storage.ts`）。
- 兜底：`localStorage["teen-plan:app"]`（IndexedDB 不可用时自动降级，写入时两边都会写）。
- 所有页面都通过 `src/lib/local/store.tsx` 里的 `useStore()` 读写，数据变更立刻写盘并更新界面。
- **数据只在这台设备 / 这个浏览器里**：清缓存、换手机、换浏览器都会看不到原来的数据。
  备份与迁移在「我」页（`/me`）：**导出备份**下载一份 `teen-plan-backup-YYYYMMDD.json`（完整的 AppData），
**导入备份**选这个文件即可整份覆盖（会二次确认）；**清空本机数据**也在这一页。
换手机 / 换浏览器 / 以后装 APK 之前先导出一份，到新设备上导入即可；数据不会经过任何服务器。

数据结构在 `src/lib/local/types.ts`，一份 `AppData` 就装下所有东西：

```
goal        最大的目标（一句话）
settings    periodCount / periodTimes（节次时间）/ termStart（学期第一周的周一）
courses     课程（星期、起止节次、周数、教室、老师、颜色）
plans       计划（kind: normal | finance；含 tasks 任务、entries 收支）
memories    忆盒条目（来自计划结算，或自己写的回忆）
```

## 功能

### 首页

第一次打开是引导动画 + 一句话目标，保存后目标一直显示在首页；右上可以随时「修改目标」。
下面是课程 / 计划 / 忆盒 / 我四个入口。

### 计划

深青描边的圆角大框，每个计划是一条同尺寸的横条（右上垃圾桶删除、箭头进入详情）。
最下面的虚线框「＋ 新建计划」起名即可新建。新建时先选**计划类型**（仅普通计划需要）：

- **习惯计划**：每天/每周坚持的事，没有截止日期，标题前没有方块；
- **目的计划**：有截止日期（年 / 月 / 日三个输入框），标题前有一个空心方块，点一下打勾即「完成」，
  再点一下取消；完成/取消会自动写入或移除一条忆盒记录。

再选**计划类别**（顶部有筛选：全部 / 普通 / 学习 / 旅行 / 情感 / 财务）：

- **普通计划**：任务清单，做完/放下后自动收进忆盒；
- **学习计划**（靛蓝）、**旅行计划**（琥珀）、**情感计划**（玫红）：和普通计划一样的习惯/目的逻辑与任务清单，
  只是每类有自己的图标、配色和主题渐变卡；空任务时会给出几条建议任务，点一下即可加入；
- **财务计划**：进入财务报表页（顶部 剩余钱财 | 总收入 | 总支出），不显示计划类型和方块。

**排序**：习惯计划和财务计划排在前面；目的计划排在后面，按截止日期由近到远（同一天再按新建时间倒序）。

计划详情点「完成这个计划」或「先放下」，会生成一条忆盒记录（带完成日期；放下的会记下原因）。
普通计划的详情页里，大圆角框右下角有一个与图标同色的 **＋**（`添加具体计划`）：填具体计划名称、阶段（开始 / 持续 / 收尾）、
计划截止时间（年 / 月 / 日），确定后加入清单；清单按截止时间由近到远排。每条具体计划左侧是方形打勾键（完成划线、再点取消），
右侧是垃圾桶（确认后删除）。**未完成且截止时间不早于今天**的具体计划会用和课表「今天是第几列」一样的高光（青色描边 + 阴影）。

### 财务报表

- 顶部三个数字：剩余钱财 | 总收入 | 总支出，金额按「分」存、显示两位小数，剩余为负显示红色。
- 「收支明细」右上角 ＋ 记一笔：收入/支出分段按钮、金额、年/月/日三个小格子（可点日历一次改完）、备注。
- 备注是自绘的选择面板：收入 4 项；支出按 食物 / 衣物 / 住房 / 通勤 / 学业 / 数码 / 娱乐训练 七大类分组，
  最后「自定义备注…」可以自己写（40 字以内）。预设见 `src/lib/finance-notes.ts`。
- 点明细里任意一笔可以改类型/金额/日期/备注（会按日期重新排序）；弹窗左下角垃圾桶先确认再删。
- 明细下面是「余额变化」折线图（`src/components/finance-chart.tsx`，纯 SVG）：横轴日期、纵轴余额，
  刻度按数据自适应，余额为负会自动出现负刻度；手机上可横向滑动。

### 忆盒

- 完成或放下的计划会自动落进来，按「年 → 月」分组，显示标题、一句话、日期和 ✓ / ↺ 标记。
- 顶部统计「今年 N 件做完 · M 件先放下」，可以按年份切换（`src/components/memory-browser.tsx`）。
- 计划删了，忆盒里的记录还在；每条忆盒右侧有垃圾桶按钮，点一下会先确认「把这条从盒子里拿出来吗？」再删除；
  底部「＋ 写一条不挂计划的回忆」可以记任意一天的事，还可以**上传一张照片**：
  选图后在前端压缩成最长边 1280px 的 JPEG（`src/lib/photo.ts`），以 data URL 存在 `MemoryItem.photo` 里；
  列表显示缩略图、点开看大图，支持换一张/移除，原图不会上传到任何服务器。导出备份时照片也一起进 JSON（文件会变大）。
- 数据模型见 `src/lib/memory.ts`（心情、类型、排序都在这里）。

### 课程表

点任意格子添加课程（名称、周数、节次、教室、老师、颜色）；点已排好的课可以改或删；跨节次的课合并成色块。
顶部 App 风格的工具条：`‹ 第 N 周 [今天] ›`，右边 ＋ 添加课程 / 导入课表 / ⋯ 设置（视图切换、跳到某天、
学期第一周的周一、回到本周）。表格第一行是日期条，今天用深色胶囊标出，今天这一整列还会加一个深青外框（左右 2px、上下 2~3px，列内横线仍 1px）并加深底色；手机上 7 列压进一屏，不需要横向滚动。

- **周视图**：按周翻，按周数过滤掉这周不该上的课（如「3-15 周」「单周」），并列出「另有 N 门课不在这一周」。
- **日历**：按整月看，点某天在下方看当天课程；过去、未来都能翻。
- **从教务导入**：不需要在网站里填学号密码。点「打开教务系统」在新标签页登录学校教务 → 保存课表网页（或复制源码）
  → 回来选文件导入。导入是覆盖式的：同一格有课就替换（沿用颜色），空格保留原课。
  导入时会顺带从页面里读「当前第 N 周」（正方隐藏域 `dqzc`，或页头「2026-2027学年第1学期第14周」），
  再按文件的保存日期反推学期第一周（第 1 周的周一），所以不需要手填；没识别到时才在右上角 ⋯ 里补。
  解析在 `src/lib/jwxt/parse-schedule.ts`，支持正方教务的网格表和各种「课程列表」写法。
> **注意**：教务默认打开的是「周课表」——只有这一周要上的课，不在本周的课（单周/双周/其它周次）页面里根本没有。
> 要一次导入整学期全部课程，请先在教务里点「全部课表」选项卡再保存（这一步写在导入弹窗的第 2 步说明里，网站不再自行判断/弹警告）。

### 我

占位页，之后放账号、数据导出、主题等设置。

## 目录结构

```
src/app/                # 页面（全部客户端渲染）
  page.tsx              # 首页：目标
  plans/page.tsx        # 计划列表
  plan/page.tsx         # 计划详情（?id=）
  courses/page.tsx      # 课程表
  memory/page.tsx       # 忆盒
  me/page.tsx           # 我
src/components/         # 业务组件（goal-*, plans-*, finance-*, timetable, memory-*, import-*）
src/lib/local/          # 纯前端数据层：types / storage / store
src/lib/                # 领域逻辑：periods / weeks / dates / money / course-colors / finance-notes / memory / jwxt
scripts/serve-out.mjs   # 静态产物本地预览
public/                 # 静态资源
```

## 旧版本（已废弃）

`prisma/` 里是上一版服务端的数据结构和 `dev.db`（旧数据还在这儿），`scripts/backup-db.mjs` 是当时的备份脚本。
纯前端版本不读它们；需要旧数据时按 [DEPLOY.md](./DEPLOY.md#三数据迁移旧-sqlite--新纯前端) 里的方法导出成 JSON 再导入。
