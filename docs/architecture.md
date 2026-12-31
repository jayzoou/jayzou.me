# 架构与维护入口

## 博客与学习站

博客在 `www.jayzou.me` 和 `jayzou.me` 使用 [学习站](https://learn.jayzou.me/)。「更多」提供总入口，文章通过 `shared/ai/learningLinks.ts` 的公开路径关联课程、实作和闭卷练习。跨站链接不发送来源页，也不拼接当前 URL 或浏览器记录。学习站沿用博客原文地址，经主域跳转到 www。各域名的浏览器记录独立，旧地址继续保留，切换入口时不自动复制或合并数据。

本机默认访问 `http://127.0.0.1:5190`。构建时可用 `VITE_LEARN_ORIGIN` 指定 HTTPS 来源。其他主机未配置时隐藏入口。发布前应验证目标域名的 HTTPS 和公开版标识，检查文章锚点、回链与阅读索引版本，再切换博客流量。撤回时先恢复原博客部署，保留原学习站和已使用的存储来源。

博客仍在仓库根目录。[`learn/`](../learn/README.md) 是私有 npm 工作区，有独立的入口、路由、内容、Vite 配置、预渲染和 Playwright 测试。两站各自在 `package.json` 声明依赖，根目录统一安装并锁定版本。两份应用的 TypeScript 配置继承 [tsconfig.base.json](../tsconfig.base.json)，各自选择检查范围。博客的文章目录、导航、阿橘知识库和 API 不读取课程数据。

| 要改的内容 | 维护位置 |
| --- | --- |
| 课程顺序、概念关联、练习进度或示例下载 | `learn/src/`，从 [course.ts](../learn/src/course.ts) 开始 |
| 博客文章结构、文章专属节点和技术讲解 | `pages/`、`src/content/catalog.ts` 和 `src/component/posts/` |
| 实验数据与模拟逻辑 | `shared/ai/` 的 `ragLab`、`streamLab`、`sdkLab` 及对应状态模块 |
| 切换、时间线、数据面板、检索与引用核对 | [shared/experiments](../shared/experiments/)，状态和样式由调用方按需传入 |
| 颜色、字体等基础变量与图标 | [shared/brand](../shared/brand/)，博客的 `public/favicon.svg` 用相对符号链接保留原地址 |

只在两站实际复用时提取组件。博客保留 [LabControls](../src/component/panorama/LabControls.tsx) 的原导出路径。[博客的 RAG 实验](../src/component/posts/ai/rag/Experiment.tsx) 负责文章节点和步骤映射，学习站直接使用共享实验。两站独立管理页面样式和交互进度。[ESLint 规则](../scripts/import-boundaries.mjs)检查导入、转导出和字面量动态导入，阻止应用互相引用和共享实验依赖站点实现。

### 文章与练习互链

[公开路径清单](../shared/ai/learningLinks.ts)记录文章、课节和可选实作、标准题之间的对应关系。文章的发布状态与标题仍在博客目录维护。学习站负责验证课节、实作和题目是否确实匹配。文章可以引导到多节课，实作也可被多个课节复用。保留文章自己的引导文字与旧锚点，避免拿第一个任务或第一道题代替具体目标。

博客[学习入口](../src/component/LearningLinks.tsx)只接收公开键，客户端按 [learnOrigin](../src/lib/learnOrigin.ts) 解析域名。导航与文章共用同一个域名配置。入口从知识库抽取中排除。学习站[文章回链](../learn/src/ReadingLink.tsx)仅以有效课节或实作查公开路径。跨站链接禁止发送来源页地址，不拼接当前查询、片段、个人题号或用户输入。两站不相互请求学习接口、不共享本地存储。

[考查说明](../shared/ai/learningScopes.ts)按公开题标识区分主实作、辅助实作和专项验证。同一实作在不同题下可以承担不同作用。博客的附加课节分别呈现自己的实作和闭卷入口。学习站从既有关系解析目标，构建时校验专项锚点。说明不参与题库版本、用户改绑、评分或复习计算。

联调时使用默认未设置 VITE_LEARN_ORIGIN 的本地构建。在根目录运行 `npm run check:all` 后运行 `node scripts/check-learning-links.mjs`。已有 Chrome 时加 `PLAYWRIGHT_CHANNEL=chrome`。联调脚本在隔离浏览器中将两站请求交给各自构建目录，不访问个人服务。桌面和手机遍历公开清单，分别走通课节返回、经实作返回和闭卷对照后返回，核对题目范围、来源页保护与存储隔离。单站检查仍可独立运行。

### 各自检查与构建

| 变更 | 本地检查 | 推送到 main 或提交 PR |
| --- | --- | --- |
| 仅 `learn/**` 或学习站工作流 | `npm run check:learn` 和 `npm run check:public --workspace=learn` | [学习站检查](../.github/workflows/learn.yml) |
| 仅博客、API、文章或博客专用工具 | `npm run check` | [博客检查](../.github/workflows/check.yml) |
| 共用的三个目录、依赖锁、运行环境、公共检查配置或同时改两站 | `npm run check:all` | 两套检查各自运行 |

两套工作流分别运行轻量的 [scope 判断](../scripts/release/changes.mjs)，按实际文件差异决定是否检查、打包。跨目录移动同时计入两边。仅测试和工具变化只做检查，文档维护跳过构建。共同依赖和锁文件变化保守地处理为两站都受影响。PR 永不发布。main 上也可以分别手动触发。

学习站检查只检出学习站、所需的共享目录、脚本和根文件。发布包仅取经过清单、敏感信息和访客隔离检查的 `build/learn-public/`，另附 CI 生成的 `release.json`。兼容本机工作台的 `build/learn/` 不作为发布源。博客独立生成 `dist/` 和 `build/api/`，API 的锁文件由根锁裁剪，排除本地工作区。两站的 [release.json](../scripts/release/manifest.mjs) 分别记录自己的构建身份。

两站复用[发布任务](../.github/workflows/deploy.yml)，各用独立环境、开关、队列、域名与回滚目标。博客分批切换静态站和 ECS，检查发布编号与知识版本，学习站不等待 ECS。切换步骤和故障恢复见[自动发布](ecs-deploy.md)。

## 内容只有一份目录

`src/content/catalog.ts` 是分类、系列、文章标题/摘要、显示顺序和发布状态的唯一来源。分类列表、栏目导航、文章页目录判断、静态 HTML 的 title/description/canonical、客户端导航后的页面信息，以及内容校验都读取它。正文仍在 `pages/`，文件路径仍决定 URL。

- `published`：必须有非空 MDX，生成可点击的列表项。
- `planned`：仅在目录源码保留待写选题，不展示在公开列表中，也不创建正文、链接或页面。
- `reserved`：用于已有空白 URL 的兼容保留，必须有原因；不在列表出现，静态页面标记 noindex。已有占位包括执行上下文和事件循环的空白副本。

新增文章只需添加 MDX 和相应分类的目录项。例如：

```ts
{ path: '/posts/ai/new-topic', title: '新主题', description: '文章摘要', topics: { agent: 3, tools: 2 }, status: 'published' }
```

新增分类时，在目录中填写分类名称 `label`、简介 `description` 和文章列表，并创建 `Index.mdx`：导入通用 `CategoryPage`，传入该分类的 `id`。一级栏目和二级分类读取目录，公开列表按目录顺序展示已发布文章。`navigation: false` 的分类不会出现在分类导航中。如果栏目只有一篇独立教程，允许唯一的已发布文章与分类共用路径，直接将正文写入该目录的 `Index.mdx`。导航可直接指向教程，同分类只允许另有 reserved 历史空白页。

系列定义放在 `seriesCatalog`，包含标题、简介和状态（`completed` 或 `ongoing`）。可选的 `featured` 控制首页推荐，`followUp` 指定末篇推荐的另一个系列。文章通过 `series: { id: 'how-ai-works', topic: '训练' }` 指定系列和导航短标题。省略 `series` 即为独立文章。一个分类可以有多个系列，篇序、总数和相邻篇只依据同系列已发布文章在目录中的顺序计算。

分类与文章 URL 分开维护。比如 `ai-basics` 的目录在 `/posts/ai-basics/`，正文仍用原来的 `/posts/ai/…` 地址。调整分类时移动目录项，保留文章路径和 MDX 文件。[文首导航](../src/component/ArticleSeries.tsx)和[页尾翻篇](../src/component/ArticlePagination.tsx)由文章布局挂载，不用在 MDX 手写目录。系列内和交互作品内按目录顺序翻页。系列末篇可指向后续系列。独立文章和系列文章均可在 [readingLinks](../shared/ai/readingLinks.ts) 指定一篇「接着读」及理由。

`check:content` 会检查系列定义与短标题缺失、同系列散落在多个分类、元数据遗漏、状态/源文件矛盾、重复路径、分类首页缺失及静态 head 与目录不一致。`scripts/content-policy.mjs` 只是目录中 reserved 项的兼容导出，不单独维护例外。

## MDX、路由与静态生成

1. `npm run build:site` 运行 [build-site.mjs](../scripts/build-site.mjs)，向 Vite 8 的 `build()` 注册 `sidepages/react`。SidePages 1.2.1 直接扫描 `pages/`，用 `indexNames: ['Index']` 保留大写 `Index.mdx` 的目录首页语义。`mdx: 'external'` 复用 [Vite 配置](../vite.config.ts) 中的 MDX 编译链，保留组件提供器、表格、公式、Shiki 和文章记录，无需生成临时 TSX。
2. `mode: 'static'` 和 `hydrate: true` 为每页生成静态 HTML、样式链接和接管脚本。`document` 设置语言、图标和安全区视口。`resolvePage` 从目录读取标题、摘要、规范网址和 noindex。默认使用 [站点入口](../src/site.ts)，已发布文章改用含 `ArticleLayout` 的[阅读入口](../src/reader.ts)。两者共用 [createSite](../src/main.tsx)，服务端只创建当前页的内存路由，浏览器接管后使用浏览器路由。详见[迁移实测](./sidepages-migration.md)。
3. 浏览器通过 `import.meta.glob` 声明其他 MDX 的按需导入。React Router 的 `lazy` 在切换文章时并行加载正文和阅读布局，后者提供目录、阅读工具、MDX 组件和前后篇。共享布局保留导航、阅读索引缓存与探索状态。不要在入口顶层等待动态导入，页面可能反向引用共享模块。
4. `dist/sidepages.json` 记录静态 URL 与 HTML 文件的映射。`onPagesResolved` 校验每页有接管入口和唯一的正文模块，把 MDX 源文件、URL 和客户端文件名写入 `dist/.vite/pages.json`。只有站点入口和阅读布局仍从 Vite 的 `moduleIds` 补录，供预加载、预算检查和浏览器测试使用。
5. [enrich-html.mjs](../scripts/enrich-html.mjs) 核对清单，通过 `modulepreload` 并行请求站点入口、本页 MDX 和需要的阅读布局，随后用最终 HTML 补全文章记录并写入旧链接跳转文档。页面信息由 SidePages 直接输出。[内容检查](../scripts/lib/html.mjs) 解析实际的 `<head>`，检查缺失、重复和与目录不符的标签。
6. 开发服务通过 `index.html` 和 [dev.tsx](../src/dev.tsx) 运行客户端路由，首次访问也按需加载正文。生产验证请先构建再预览。预览按多页站点提供目录首页，缺斜杠时保留查询串并跳转，未知地址交给静态主机返回 404。浏览器内另有 `*` 兜底和根路由 `errorElement`。

浏览器目标为 ES2022。SPA 导航使用 React Router 的滚动恢复，新页面从页首或目标锚点打开，浏览器返回恢复原历史位置。Vue 教程的三个异步实验在挂载前后沿用各自的最小高度，避免实验加载时推移已恢复的阅读位置。客户端路由切换后正文以短淡入过渡（遵循减少动画偏好）。文章在静态页面上即居中，目录读取完成后只占用侧边留白。

[rehypeMathStyles](../scripts/rehype-math-styles.ts) 在 KaTeX 转换后检查公式节点，给含公式的 MDX 添加样式导入。静态首屏和站内导航共用这个依赖。助手的 `StreamingMarkdown` 也导入同一份样式，普通页面无需随站点入口加载公式字体声明。

## 首页、文章索引与助手

### 首页最近动态与独立时间线

[首页工作台](../src/component/HomeActivity.tsx) 与 [动态时间线](../src/component/ActivityTimeline.tsx) 共享 [DeskStatus](../src/component/DeskStatus.tsx)、[DeskCat](../src/component/DeskCat.tsx) 和[工作台文案](../src/content/desk.ts)。两处都从 `useActivity` 获取当前工作、任务和歌曲。时间线页头完整显示歌名，无实时活动时显示「阿橘和 Jay 的日常」。首页原生 `details` 在静态 HTML 中也可以展开，文章通过 `fromActivity` 返回 `/#activity`。独立页 `/activity/` 按北京时间分月，`?source=articles` 和 `?source=github` 筛选来源。文章通过 `fromTimeline` 返回对应筛选和锚点。项目在新标签页打开。

没有实时活动时，阿橘根据列表首条动态的 `kind` 选择[桌面道具](../src/component/DeskScenes.tsx)。时间线使用筛选后的第一条。文章对应翻书，新建仓库对应看蝴蝶，推送或仓库更新对应纸飞机，发布版本对应发射火箭。没有动态时保留原来的桌面。Codex 工作时在键盘上踩奶，摸头或喂鱼时暂停道具动作。系统开启减少动态效果后只显示静态姿势。场景切换复用已有订阅，不增加请求或定时器。

首页工作台沿用动态的北京时间。测试、部署、写博客或使用 Codex 时，22:00 至次日 06:00 打开暖黄色台灯，零点后阿橘偶尔抬头打哈欠。听歌时仍戴耳机。互动和提示会打断哈欠，减少动态效果时保留静态灯光。时间来自 `useActivity` 的半分钟时钟，按整分和半分刷新，收到工作状态时也会校时。夜间效果只在首页渲染。

- [构建插件](../scripts/recent-articles.ts) 读取最近 100 次涉及文章 MDX 的新增和修改记录，排除无父提交的根节点，避免浅克隆把所有文章误标为新增。按路径去重，使用 catalog 筛选 `published` 并读取标题。CI 检出完整历史。Vercel 浅克隆本站时，[构建脚本](../scripts/build-site.mjs) 会从公开仓库补齐 main 历史，仍按当前提交构建。拉取失败或超过 20 秒则使用已有历史。没有可用记录则显示不带时间的精选。修改文章组件、未提交文件和单独部署不会生成新的正文记录。
- [公开项目接口](../server/src/activity.ts) `GET /api/activity` 沿用站点来源限制，在 AI 会话中间件之前处理，不签发 Cookie、不调用模型。每个进程按需读取 jayzoou 最近更新的 100 个公开仓库及最近 100 条公开事件。无令牌，五分钟缓存并合并并发请求，遵守更长的 GitHub 轮询间隔。事件接口失败时仅用仓库数据，公开列表不可用则返回空数组。
- 只保留近 30 天内本人名下公开、非 fork 项目。每个项目按最近活动向前合并 24 小时，依次优先展示版本发布、创建仓库、本人推送。仅有仓库推送时间时标为仓库更新。返回类型、仓库名、时间及可选的推送次数，链接在浏览器按固定域名生成。未采集设备状态或对话。
- [数据合并](../src/lib/useActivity.ts) 在首页最多展示五条，尽量保留两种来源。时间线展示数据窗口内每篇文章、每个公开项目的最近一次更新，无需手工维护历史表。接口不可用时保留静态文章。
- [推送服务](../server/src/activityStream.ts) 在同一接口按 `Accept: text/event-stream` 提供 SSE，普通 GET 仍返回 JSON。每进程共享订阅，15 秒心跳复用项目缓存，缓存刷新后推送项目列表。没有订阅时停止定时器。最多同时保留 128 条流，超过时返回快照。网关应按 Accept 区分响应，关闭事件流缓存和缓冲。
- [浏览器订阅](../src/lib/activityStream.ts) 使用不带凭据的 fetch 读取单行 JSON 事件。页面隐藏、离开、打开分享实验或「拆开看看」时断开，恢复后重新订阅。断线或连续 35 秒收不到心跳时撤下状态，尝试 JSON 快照并重连。测试预览使用空的项目列表，浏览器用例不访问 GitHub。

### 房间与本地预览

- [首页](../src/component/HomeActivity.tsx)把已有的半分钟时钟和当前工作状态传给[环境计算](../src/lib/deskEnvironment.ts)。首个静态画面采用统一的白天底色，浏览器接管后按北京时间校正，切回标签页时立即刷新。清晨、上午、正午、午后、黄昏、入夜、深夜、凌晨分别从 05、07、11、14、17、19、22、00 时开始。日月在窗内的移动轨迹用于表现时间，不表示深圳观测方位或实际升落时刻。
- [房间](../src/component/DeskRoom.tsx)采用 B 版半开放布局，保留吊盆、小窗、城市和细桌沿。窗景局限在玻璃内，挂饰独立叠加，阿橘、灯光与桌面道具在前景。日常与休息使用相同的房间。时间线和本站幕后没有传入房间，保留原来的头像。系统偏好减少动态效果时保留静态窗景。
- [天气服务](../server/src/deskWeather.ts)通过公开的 `GET /api/desk-weather` 提供深圳固定网格（22.5431° N、114.0579° E）的[当前模型天气](https://open-meteo.com/en/docs)。后端向 Open-Meteo 请求天气代码、昼夜标志和温度，不接受城市或坐标参数，不转发访客标识。返回归类后的窗景、数据时间（毫秒）、昼夜、摄氏温度和缓存标志。来源链接显示在工作台下方。请遵守 [Open-Meteo 的非商业免费接口条款](https://open-meteo.com/en/terms)。设置 `DESK_WEATHER=false` 并重启 API 可关闭。
- 每个进程按需缓存，合并同时发起的查询。后端和[首页](../src/lib/useDeskWeather.ts)按数据时间对齐 15 分钟更新周期。上游超时 5 秒，失败后 3 分钟再试。旧数据标注缓存，距数据时间满 45 分钟即丢弃。没有可用数据或关闭时返回 204，前端无有效缓存时显示普通昼夜窗景。页面隐藏暂停，返回或联网立即检查。天气独立于活动流、工作状态和动态时间线。
- [窗外](../src/component/WindowWeather.tsx)按天气代码区分晴、多云、阴、雾、不同强度的雨和雪。昼夜以当前天气的昼夜标志为准。白天晴朗时有窗格投光，阿橘偶尔眯眼。阴雾时光线变柔，阿橘歪头。雨雪时偶尔望向窗外，雷雨不闪屏，积雪只出现在窗景里。互动、休息和凌晨工作时的哈欠优先。没有天气数据时保留按北京时间计算的昼夜。
- 通过 `npm run dev` 打开本机回环地址的 `/?desk=room`、`/?desk=yard` 或 `/?desk=holiday`。[开发入口](../src/dev.tsx)在这三个地址按需加载[环境预览](../src/component/DeskPreview.tsx)，不启动首页活动订阅或互动计数。面板复用首页场景与天气组件，房间默认跟随深圳天气和北京时间，后两个入口分别模拟晴朗的周六和国庆假期的周一下午。手动调整日期、时间或窗景后进入模拟模式，点「深圳实况」恢复。「播放一天」循环选定的日期。日期按钮只会选中真实的示例日期，面板与首页共用同一份日历。[慢放检查](../src/component/MotionReview.tsx)在独立预览中控制同一套 CSS 动画的播放位置，支持变速、拖动和按 1/60 秒步进。所有选项只保存在面板内存里。
- 同一开发入口的 `/?desk=compare` 按需加载[版本对比](../src/component/DeskComparison.tsx)。各版共用模拟数据、`DeskCat`、相同取景范围和首页卡片的容器查询。桌面卡片宽 704 px，手机按所选屏宽扣除两侧各 16 px。默认「阿橘动作」由一份微动作调度同时驱动所有卡片，A 保留调整前的造型，B 在[姿态样式](../src/component/DeskPoses.module.css)里调整视线与动作节奏，C 进一步调整身体、卷尾和背景。首页默认的 D 版沿用 B 的肩背宽度，略微缩小清醒时的头部，保留较轻的卷尾和淡化的窗景。放大对照直接缩放原 SVG。切到「房间布局」可比较原有的细桌沿、半开放房间和完整房间。切换版本只在开发预览内生效。[动作预览](../src/component/DeskPreview.tsx)和版本对比都用本地的模拟互动，不访问互动计数或真实工作状态。

#### 周末和法定节假日的小院

- [首页工作台](../src/component/HomeActivity.tsx)按北京时间读取日历的 `kind`。`weekend` 和 `holiday` 共用小院规则，覆盖法定节假日放假安排里的平日，排除调休补班。生日、圣诞节和博客周年只影响装饰与穿戴。活动流或快照成功返回、连续空闲 750 毫秒后切到[小院](../src/component/DeskYard.tsx)。历史动态继续显示。工作、听歌、休息姿势、伸展和醒来都优先，断线本身不会触发出门。
- [场景规则](../src/lib/deskYard.ts)让阿橘在小雨时到门廊玩球，其余雨雪天气回屋。夜间、阴天和雾天不追蝴蝶。没有天气数据时按北京时间区分昼夜。院门保留节日装饰，黄昏和夜间亮灯。
- [动作调度](../src/lib/useDeskMotion.ts)在入院 1 至 2 秒后开始。拨球、扑落叶、够蝴蝶和打滚的初始权重分别为 40、25、20、15。先排除不适合天气的动作，有多种选择时避免连续重复。两轮之间休息 5 至 12 秒，穿插一次微动作。离屏或切到后台时取消排期。
- [小球](../src/component/CatYardPlay.tsx)的触摸范围跟随球心。键盘使用与头像并列的原生按钮。点击或按回车触发追球，从球当前位置滚出，摸头或喂鱼可随时接管。追球只在本页播放，不触发互动计数、访客存储或历史事件。开启减少动态效果时用静态姿势反馈。

#### 自然微动作和逐帧检查

- [微动作调度](../src/lib/useDeskMotion.ts)只在首页房间与本地环境预览生效。按场景选择可用动作，各自抽取触发时间和冷却时间，工作和趴睡时延长动作间的停顿。工作与音乐同时出现时保留工作动作，尾尖由音乐节拍控制。同一时刻最多保留一个微动作定时器。动作由 CSS 驱动，时长与回放共用。遇到互动、伸展、玩球、醒来、切换任务或展开动态，当前微动作让位。冷却时间保留在组件内，恢复时不补播。凌晨的哈欠单次持续 2.25 秒，期间前爪停下，结束后恢复快速眨眼。动作不读取个人活动时长，不增加请求、存储或时间线事件。
- 互动提示和动画共用可见性观察。头像区可见至少四分之三才允许邀请。部分可见时继续播放，完全离屏、切到后台或进入探索时暂停循环动画，取消姿势过渡、鱼干追踪和微动作定时器。返回后按最新状态重新排期。系统偏好减少动态效果时关闭微动作。雨线、雪点按景深合并路径，玻璃水滴分两组滑落。
- 在本地慢放面板选中微动作后，自动调度暂时停止。洗脸与揣爪用书桌姿势，踩奶与梦中轻动用软垫，拨笔用手账，追光和看窗蝶用夏日晴窗，打哈欠用凌晨工作场景。切换动作、尺寸或场景时重新收集 CSS 动画，拖动进度时复用这些动画。慢放面板区分空闲伸展与久坐伸展。两条前腿各用同一长度驱动腿和爪尖，伸展时先移动肩膀，再向前滑爪。慢眨眼、洗脸与揣爪共用眼睑遮罩，闭眼线和瞳孔交替出现。洗脸要检查舌尖与爪、爪与脸颊的接触，拨笔要检查笔尖在爪子到达前保持静止。[浏览器用例](../tests/e2e/desk-cat.spec.ts)覆盖这两条动作轨迹与滚动暂停、恢复。

#### 四季、月相和绿植

- [自然变化](../src/lib/deskNature.ts)复用房间时钟。四季与吊盆按北京时间的日期切换，月相按同一瞬间计算。初始静态页用普通白天和绿叶吊盆。无需定位、额外接口、本地存储或状态同步，不生成动态记录。
- [季节窗景](../src/component/WindowSeason.tsx)按月份配色。3～5 月为花枝和落瓣，6～8 月为绿荫、白天的蝴蝶和夜里的萤火虫，9～11 月为枫叶，12～2 月为松枝和红果。雨雪、雾和阴天停用飘落与飞行动画，云层在树枝后，雨雪在前。冬天不会自动下雪。
- [月亮](../src/component/DeskMoon.tsx)采用 Jean Meeus《Astronomical Algorithms》第二版第 48 章的简化月相角公式，按受光比例绘制亮面。外缘取半圆，内缘取沿水平方向压缩的半椭圆，半月时内缘为直线。暗面透出原有夜空，柔光跟随亮面。受光不超过 0.8% 时隐藏月亮，达到 99.2% 时画整圆。盈月亮在右侧，亏月亮在左侧。倾角和窗内路径为构图示意，不计算深圳当地月出月落或实际方位。新月、上下弦与满月的名称取各自相角附近约 10° 的范围。晴夜、多云夜及无天气数据的夜晚显示，阴雨雾雪时隐去。[月相测试](../scripts/desk-nature.test.mjs)用 [NASA 月相表](https://eclipse.gsfc.nasa.gov/phase/phases2001.html)的世界时样本校验。
- [吊盆](../src/component/HangingPlant.tsx)每月 1 日长出新芽，6 日展叶、12 日垂藤、18 日结花苞、24 日起开花，花色随季节变化。这个循环独立于浇水动作、访问次数和个人工作时长。
- [预览控件](../src/component/NaturePreview.tsx)通过选择日期复用首页计算。四季按钮保留当月日序，成长按钮选当月对应阶段的首日。月相按钮优先选本月最接近的晴夜，必要时取邻月日期。「播放整月」从本月 1 日开始，循环演示每天北京时间 21 点的晴夜，隐藏页面时暂停。百分比是月面受光比例的估算值。

#### 日历与节日装饰

- [日历](../src/lib/deskCalendar.ts)使用房间同一时刻的北京时间，静态渲染不选节日，跨零点后按原有时钟更新。生日固定为 2 月 17 日，圣诞节为 12 月 25 日。周年从根提交 `ca3b0db` 的 2025 年 3 月 30 日起算，2026 年 3 月 30 日为一周年。浅克隆也能计算周年数。
- 全国放假的七类节日按[放假办法第二条](https://app.www.gov.cn/govdata/gov/202411/12/521605/article.html)确定。按国务院办公厅的 [2025 年](https://www.forestry.gov.cn/c/www/szxx/594663.jhtml)、[2026 年](https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html)、[2027 年](https://www.forestry.gov.cn/lyj/1/szxx/20261105/695102.html)通知覆盖放假区间，10 月 6 日在 2025 年国庆连休中额外叠加中秋。周末在室内时桌上增加小鼠玩具，补班日优先展示日历。不会推断个人出勤或改变状态流。
- 更新时在 `schedules` 新增一年的 `breaks` 和 `makeup`，用月日数字表示首尾都包含的区间和补班日，同步更新 [日历测试](../scripts/desk-calendar.test.mjs)。没有年度安排时保留自然周末、固定日期和已核对的节日本日，不推测连休和补班。春节、清明、端午、中秋日期已按香港天文台的 [2028](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2028.pdf)、[2029](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2029.pdf)、[2030](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2030.pdf) 年对照表补充。对应年度加入正式安排后可移除该年后备数据。
- [房间装饰](../src/component/DeskDecor.tsx)分挂饰和桌面摆件。生日和周年用蛋糕与气球，周年增加彩带，蜡烛标年数。2026 年春节与生日同日，保留灯笼、红包和生日蛋糕。[头饰](../src/component/CatOutfit.tsx)跟随头部，只选生日帽、圣诞帽和轻便耳机中的一种。节日小帽优先，歌曲继续显示。趴睡时把帽子放在垫子旁，减少动态效果时挂饰静止。

### 首页阿橘互动

[工作台](../src/component/HomeActivity.tsx)把阿橘与动态的原生 `details` 并列放在 `#activity` 内。点猫或「摸一摸」触发摸头，点「喂鱼干」触发喂食。静态 HTML 保留动态入口，交互在接管后启用。时间线和幕后示例仍只使用猫的展示组件。

[互动状态](../src/lib/useCatInteraction.ts)优先选择今日心情。没有心情且空闲时，阿橘可见 4 秒后邀请摸头，小院中延到 9 秒。至少 30 秒后才会再邀请一次。离屏、切到后台、展开动态或打开探索时停止提示计时，回来重新等待。每次进入首页最多两次，摸头或喂鱼后停止提示。

动作播放 1.5 秒，期间忽略连点，随后可以立即触发新动作。新动作和离页会取消上一轮请求和定时器。[姿势衔接](../src/component/CatMotion.tsx)在切换前读取关节的当前变换，用短过渡接到新动作。点猫脸时在当前脸部坐标系中区分额头、左右耳和两侧脸颊，触摸坐标与方向都不写入存储或发送到服务端。键盘激活和独立按钮默认轻抚额头。戴帽子或耳机时，小手改为轻挠脸颊。[小手和鱼干](../src/component/CatPlay.tsx)绘制在桌面道具前方，分别跟随脸部变换和嘴边的落点。喂鱼时从按钮图标出发，停在鼻尖前，咬住后按两次咀嚼的节奏裁去入口的部分。动作结束、离屏或卸载时停止跟踪。慢放按所选帧重新对齐，减少动态效果时只保留静态表情和文字。听歌时互动保留唱片与音符，工作中的两组音符交替出现。动作结束后恢复最新工作状态。只展示本轮有效的服务端人数，接口异常或超时仍有本地回应。

首次主动互动时在本机 `localStorage` 的 `jay-desk-cat-v1` 保存随机 128 位标识。站内临时对话开启或存储失败时跳过统计。浏览器不带 Cookie 向 [独立接口](../server/src/deskCat.ts) `POST /api/desk-cat/interact` 提交 `action` 和 `visitorId`。要求白名单 Origin 和不超过 256 字节的 JSON，返回动作、累计人数和是否首次计入。此接口不进入 AI 会话和用量中间件。同 IP 在滚动一分钟内最多成功 60 次、增加 10 条新记录，超限返回 429。来源地址沿用下文的可信代理设置。

SQLite 在同一事务内按动作与标识的 HMAC 摘要去重并查询人数。每个浏览器对摸头、喂食各贡献一人。共享设备、清除数据或换浏览器会影响人数。数据库保存去重记录和独立密钥，限流用的 IP 摘要随下一次成功请求清理过期记录。默认在 `AI_USAGE_DB` 同目录创建 `.desk-cat.sqlite`，也可用 `DESK_CAT_DB` 指定独立路径。生产环境所有进程共用同一主机的持久文件，放在静态站和发布包外，仅 API 账号可读写并随数据备份。测试预览使用内存库，与生产数据隔离。

### 阿橘的今日心情

- [当日累计](../server/src/dailyMood.ts)在单个 API 进程内进行，按北京时间零点切日，重启后从头开始。生产只处理验签通过的 Mac 更新，不依赖访客在线。开发环境仅在本机请求采样时累计。相邻采样间隔达到上一条信号的时限就跳过这一段，保留此前的累计。v1、v2、本机时限分别为 45、15、25 秒。
- 只累计 Codex 的忙碌信号，多会话共用一个布尔值。写作、测试和部署本身不算入工时。长时间等待期间可能漏计，标记过期前也可能多计。歌曲连续播放满 30 秒才计入，按歌名和歌手组合的摘要去重，最多保留 15 个。无法区分同名同署名的版本。
- SSE 的 `dailyMood` 和快照的 `X-Cat-Daily-Mood` 按工作 5 小时、听歌 15 首、工作 2 小时、听歌 5 首的顺序只给出最高一档。停止活动后仍保留到当天结束。不上报精确累计量，不写时间线。需要关闭时设置 `DESK_DAILY_MOOD=false` 并重启 API。
- 实时场景仅在工作时生效，按凌晨、下雨、周末、听歌写代码的顺序选一个。北京时间零点至 6 点随机说一句困话，哈欠和自发动作共用冷却时间。深圳实况为小雨、雨、大雨或雷雨时望向窗外，不用过期后回退的天气。周六、周日歪头，调休补班除外。打拍子的台词只在 Codex 编码和音乐播放同时出现时触发，写博客、测试、部署时跳过。
- [首页轮换](../src/lib/catGreeting.ts)在气泡出现时才推进。当天首次遇到累计心情或最高档变化时，先说这一档。上次刚说过同一档且有实时场景时，改说实时场景。两种同时满足时随回访交替，只有一种时只说这一种。每个场景的台词随机抽完一轮再重排，新一轮首句避开上一轮末句。
- 同一浏览器的 `localStorage` 用 `jay-desk-lines-v1` 保存北京时间日期、上次说的场景和各场景本轮已用的台词序号。跨日后下次开口时覆盖旧进度。进度不上传，不含访客标识、歌曲或精确工时。临时对话和存储不可用时仅用页面内存。开发预览 `/?desk=room` 按顺序逐句播放，独立于首页进度。
- 工作台至少四分之三可见、已连接且收起动态时，等待 5 秒（小院 9 秒）展示一条[心情文案](../src/content/catMood.ts)，4 秒后收起。休息姿势、起身、久坐伸展和主动互动优先。说过一次后，本次首页不再主动提示，切后台、重新连线或达到更高门槛也不重播。开口后 12 秒内第一次摸头或喂鱼会接着这句话回应，再显示原有互动人数。提示本身不写入访客标识，不调用模型。

### 本机 Codex 工作状态

在 macOS 上执行 `npm run codex:presence`。[安装器](../scripts/install-codex-presence.mjs) 保留其他 Hook，把[独立脚本](../scripts/codex-presence.mjs) 复制到 `$CODEX_HOME/jayzou-presence/report.mjs`，并合并用户级 `hooks.json`。默认目录为 `~/.codex`。按 [Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks) 在 CLI 的 `/hooks` 中检查并信任这五项命令。拉取仓库不会改写已安装的脚本，需要升级脚本时重新运行安装命令。`npm run codex:presence -- --remove` 关闭读取并取消注册，保留目录和脚本。

- Hook 仅在进程内解析标准输入，只使用事件名、会话 ID 和轮次 ID。会话和轮次分别取摘要，作为权限受限的 `active/` 下空文件的名字。脚本不联网、不读取会话文件，不保存或打印提示词、回答、工具参数、路径和项目名。
- `UserPromptSubmit` 创建本轮标记，`PreToolUse` 在后台续时，`Stop` 和 `Interrupt` 只撤下对应轮次，`SessionEnd` 清理该会话。并发会话各自独立。五分钟无信号时标记失效，后续开始或结束会话时清理残留。长时间只推理或等待的任务可能暂时不显示。
- 博客 API 与 Codex 在同一台机器上，使用相同的 `CODEX_HOME`。仅显式 `NODE_ENV=development` 且 API 绑定回环地址时启用。Vite 在非本机代理请求上写入 `X-Activity-Public`，API 在传输开始前检查此标记、Host 和 Origin。这条本地文件读取路径始终不向生产环境和非本机访问者提供状态。不要把本机开发 API 通过公网隧道对外开放。
- 本机 SSE 订阅者共享每秒一次的标记检查，状态变化时推送完整的 `working` 和可选的 `writing`、`task`、`track`、`pose`、`stretch`、`dailyMood`，省略可选字段表示撤下。普通快照用 `X-Codex-Working` 返回 0 或 1，写作时附 `X-Blog-Writing: 1`，播放时附 `X-NetEase-Track`（URI 编码的 JSON），正文仍为项目数组。含状态的响应均禁止缓存。回退为快照时，听歌、写作、任务和休息动作期间每 5 秒重试，仅有 Codex 工作时每 15 秒更新，无活动时每 10 秒更新以保持本机采样连续。原始状态不写入静态页、动态记录或浏览器存储。浏览器仅为[今日心情](#阿橘的今日心情)保存台词轮换进度。

### 正在写博客

[写作监听](../server/src/blogWriting.ts)在本机开发 API 启动后监听 `pages/posts/`，设 `BLOG_WRITING=false` 可关闭。它只检查文件事件和元数据，普通 MDX 新稿无需先登记。对 `Index.mdx` 则根据已发布文章路径区分正文与目录。忽略隐藏文件、空文件、删除和资源变更。工作台只接收布尔状态，不读取正文，不发送标题、文件路径或修改时间。自动保存、Codex 代写和批量更新正文也可能触发，未保存的输入无法感知。

最后一次有效保存后五分钟内，首页和时间线页头都优先显示写作，其次是 Codex。音乐状态独立更新。到期后两处都回到仍有效的状态。

### 正在测试与部署

首页和时间线页头按部署、测试、写作、Codex 的优先级显示工作状态。音乐可与任一工作状态同时显示，也可单独显示。写作时铅笔平放在手账上，测试时阿橘看着清单逐项点亮，部署时抬头看小火箭。勾选和点火都是循环动画，不表示进度和成败。任务结束后恢复仍有效的状态，保留音乐提示和歌名。两种任务都不进入历史列表。

- 本仓库的 `check`、`check:quick`、`check:base` 和 `test:checks`、`test:api`、`test:retrieval`、`test:e2e`、`test:live` 通过[启动脚本](../scripts/mark-testing.mjs)在 `build/.desk-tests/` 留下按命令进程编号区分的空文件。CI 跳过。直接运行底层工具、单独构建或打开报告不触发。无需读取进程列表、参数和输出。
- [读取器](../server/src/deskTasks.ts)只检查标记对应的进程是否存在，清理已退出或超过两小时的标记。嵌套或并行检查保留到最后一条命令退出。API 和同步程序按秒检查，短任务可能在两次采样间结束。
- [ECS 脚本](../scripts/deploy-jayzou-api.sh)取得发布锁并完成前置检查后创建 `/srv/jayzou/.deploying`。退出时清理，包括失败或回滚。API 重启后仍能读取标记，强制终止时最多显示 12 分钟。静态站发布、GitHub Actions 运行、定时轮询、下载和预检都不算 API 部署。生产环境需启用公开状态接收并更新主机上的发布脚本。
- 本机开发 API 用 `build/.deploying` 演练同一信号。设置 `BLOG_TASKS=false` 并重启 API 可关闭该进程的本地标记读取。要停止从 Mac 分享测试，重新启用同步时去掉 `--testing`。
- SSE 在完整状态中带可选的 `task`，快照用 `X-Desk-Task`，只接受 `testing` 或 `deploying`，省略即撤下。快照模式任务期间每 5 秒重试。部署期间仍接收其他状态，部署结束后重新按优先顺序显示。

### 阿橘的休息动作

- 在 macOS 上，本机开发 API 只在有本机状态请求时调用[休息动作读取器](../server/src/catRest.ts)。设置 `CAT_REST=false` 并重启开发 API 可以关闭。工作、写作、测试、部署和音乐优先。没有这些活动时，多个页面共享约每 5 秒一次的系统采样。读取器将 `IOHIDSystem` 的 `HIDIdleTime` 就地转为近期有无输入的判断，不读取按键内容、鼠标轨迹或前台应用。
- 仅在内存中累积连续有效的空闲样本，每轮随机调整伸懒腰、玩毛线球和趴睡的切换时机。单次很大的读数无法直接推进动作。恢复输入、采样失败、采样间隔超过 15 秒、时钟回拨或同步失败都会清空进度。浏览器断线后撤下动作，不靠倒计时或夜间时段猜测人是否睡觉。
- 只有首页头像使用 `pose`，可选值为 `stretch`、`yarn`、`nap`，快照用 `X-Cat-Pose`。从趴睡直接切到 Codex 工作时，阿橘从蜷卧姿势眨眼、抬头，蜷起的身体从头后收回，约 2.2 秒后回到键盘旁。摸头或喂鱼不会暂停起身，回到看书、其他任务或单独听歌后，不再重播睡醒。摸头期间切换音乐时，歌名与状态照常更新，等手离开才调整耳机。系统偏好减少动态效果时直接切换。趴睡时小帽放在垫子旁，摸头只动耳和轻蹭，喂鱼时会睁眼。空闲伸展遇到摸头或喂食时收回前爪，等下一次休息信号才重新伸展。拨球有一长一短两次，互动时球与线同步暂停，前爪放回桌面。休息动作不生成文案、个人状态或时间线记录。

### 工作时的伸展

- [伸展计时](../server/src/workStretch.ts)只在 API 进程内存中进行。开发环境沿用现有的本机状态采样，连续读到 Codex 工作、写作、测试或部署信号才计时，采样间隔达到 25 秒就重置。生产环境只计入通过验签的 Mac 工作信号，v1、v2 的中断阈值分别为 45 秒、15 秒。访客请求无法给生产状态续期，服务器独立的部署标记也不会启动计时。
- 每段连续工作随机间隔 40～50 分钟触发一次。只听歌、停止工作、信号超时、时钟回退和进程重启都会中断累计。这个时长只反映工作信号的连续性，无法判断人在电脑前坐了多久。
- SSE 的 `stretch: true` 和快照头 `X-Cat-Stretch: 1` 最多保留 20 秒，以便轮询的页面收到。只传动作提示，不传开始时间或累计时长，不生成动态记录。与空闲时的 `pose: "stretch"` 独立。
- [首页](../src/lib/useWorkStretch.ts)收到一次新提示后播放约 6 秒。[阿橘](../src/component/DeskCat.tsx)的伸展、休息与工作共用[背部、前爪和尾巴](../src/component/CatRest.tsx)。拱背时头部降低，两只前爪保持桌面高度，前腿延伸与爪尖平移使用同一组关键帧。空闲伸得更远，工作时只在键盘边小幅伸展。道具、音乐和灯光保留。互动、停止工作、页面隐藏或开启减少动态效果会取消动作。

### 网易云音乐与首页工作台

Mac 安装 `brew install media-control` 后重启开发服务。与本机 Codex 状态共用开发模式、回环地址及来源检查。设 `NETEASE_MUSIC=false` 可独立关闭本机读取。生产 API 不直接读取设备。已在 macOS 27.2.1、网易云音乐 3.1.12、media-control 0.9.1 上验证。系统或播放器更新后可能需要重新检查兼容性。

[音乐读取器](../server/src/neteaseMusic.ts)调用 `media-control get --bundle-id=com.netease.163music --no-artwork`，只接受来源匹配、正在播放且速率大于零的歌曲。切歌时短暂暂停，等 750 毫秒再确认。若同一首合唱曲暂停后只返回第一位歌手，优先保留这次播放已知的完整署名。读不到有效数据就撤下。首页工作台和时间线页头显示歌曲，两处的历史列表只合并公开项目和文章。

听歌时，唱片、耳机指示灯和音符共用每拍 500 毫秒的模拟节奏，耳朵和尾巴动作更慢。边工作边听时，保留工作道具与轻微踩奶动作，音符从三组减为两组轮流出现，同一时刻最多一组。预览面板可以切换舒缓、标准和轻快三档。节拍仅用于画面，不读取音频或测算歌曲速度。开启减少动态效果后保留静态音符、头饰和文字。

### 线上 Codex 工作状态

单台 Mac、单个 ECS API 进程。公开工作时段需要本人选择启用。所有项目共用同一个状态，访客可以观察工作时段。服务器与网关处理请求时能看到 IP、时间等连接信息。网关应限制写入频率，避免记录 Authorization 和请求正文。

1. 在 Mac 上执行 `npm run codex:sync -- prepare`，在用户目录 `~/Library/Application Support/me.jayzou.codex-presence/` 创建独立的 Ed25519 私钥，权限为 0600。重复执行复用已有密钥，仅输出公钥。把公钥放入 [presenceKey.ts](../server/src/presenceKey.ts) 后按现有流程发布。私钥不进 Git、环境变量或启动参数。换机器时重新配对并替换旧公钥。
2. [生产入口](../server/src/server.ts) 仅在显式 `NODE_ENV=production` 时启用公钥，可由服务端环境变量 `CODEX_PRESENCE_PUBLIC_KEY` 覆盖，设为空字符串后重启可关闭接收。静态站使用 `VITE_API_BASE_URL=https://myapi.jayzou.me`。确认 `GET /api/activity` 正常，跨域允许实际博客来源，网关放行签名头和 SSE 流。
3. 安装并信任本机 Hook 后，运行 `npm run codex:sync -- enable` 仅同步 Codex。要同时公开网易云音乐，先部署新版 API 与网站，再运行 `npm run codex:sync -- enable --music`。启用音乐时先用旧格式验证 API 返回 `X-Presence-Version: 2`，再替换登录任务。没有 Hook 时也可以单独用音乐模式。同步脚本与读取器会复制到用户私有目录，更新脚本后需重新 enable。无需打开开发服务。用 `npm run codex:sync` 查看模式，用 `npm run codex:sync -- disable` 卸载登录任务并尝试撤下状态。

4. 需要公开写作时，从日常写作的仓库运行 `npm run codex:sync -- enable --writing`，同时分享音乐可再加 `--music`。先确认接口支持 `X-Presence-Writing: 1`，再替换登录任务。Mac 私有目录内的 `writing.json` 保存本机正文目录和独立文章的目录路径，移动仓库或增加独立文章目录后重新启用。
5. 在同一条 enable 命令中带上 `--testing` 可增加当前仓库的测试状态。同步程序先确认 `X-Presence-Testing: 1`，在 Mac 私有目录的 `tests.txt` 保存标记目录。只有测试中才在 v2 附上 `task: "testing"`，每 5 秒续期，停止或 15 秒未续期时撤下。接收端拒绝 Mac 声明部署。
6. 休息动作需单独加 `--rest`，同步程序先确认 `X-Presence-Rest: 1`。仅在休息期间发送形如 `{"working":false,"pose":"yarn"}` 的 v2 正文，每 5 秒续期，最长有效 15 秒，收到 v1 即撤下。接收端拒绝附带空闲时长、输入时间或其他字段的动作。访客仍可能通过观察动作变化大致推测活动规律。要关闭，重新启用同步时去掉 `--rest`。

[同步程序](../scripts/codex-publisher.mjs) 从匿名标记读取忙闲，状态改变时向固定 HTTPS 地址发送。仅有 Codex 状态时使用 v1 的 0 或 1，工作中每 30 秒续期。写作、测试或播放时使用 v2，除 `working` 外只附上当前有效的 `writing: true`、`task: "testing"` 和歌曲 `track: {title,artist}`，每 5 秒续期。签名覆盖版本、时间和完整正文，限制 2048 字节。不传播放进度、封面、项目、路径、对话或会话 ID。不跟随重定向。断线重试只读取最新值。没有状态或动作时不定时上报。

[生产接收端](../server/src/publicPresence.ts) 验签并拒绝超过 30 秒时差、重复或倒序的更新。仅在内存保留当前状态和验签时间。收到 v1 即撤下歌曲、写作和测试标记，未续期时歌曲、写作和测试状态 15 秒过期，Codex 状态 90 秒过期。进程重启清空。网关不要记录请求正文、签名或歌曲响应头。公开期间访客有可能自行记录曲目信息。

### 文章入口与助手

- 首页展示文章的 `featured` 摘要，按 `order` 排序。首页、索引、最近文章和站内目录示例以 [catalog.ts](../src/content/catalog.ts) 的 `categories` 为准。交互作品的步骤保存在 `works`，由[项目分组](../src/content/projectGroups.ts)生成入口。`part` 是步骤名，可用 `startAt` 指向具体练习。作品内的步骤链接和上一步、下一步使用同一地址。全景教程通过 `startAt` 进入节点时在讲解里显示作品和步骤名。`#lab-` 链接在实验前显示教程和路径，可通过路径的 `question` 提示读者动手尝试。
- `readingGroups` 包含文章和作品，供静态生成、元数据、阅读工具、学习路线和知识快照使用。作品仍使用原 URL，导航高亮「项目」，快照以「作品 · 名称」标明出处。正文与作品入口分开维护，学习路线只推荐仍有正文的内容。
- [文章索引](../src/component/ArticleIndex.tsx) 的静态 HTML 包含话题入口和全部已发布文章链接。导航栏「文章」进入默认的[话题空间](../src/component/topics/TopicSpace.tsx)。`view=list`、`category` 或 `q` 打开完整目录。默认使用 `latestArticles`，按 `publicationOrder` 降序，标题旁显示系列篇序。分类视图按系列和独立文章分组，搜索先排标题完整相等、包含完整词组、包含全部查询词的文章，其次匹配其他字段。同一档中站内别名或作品步骤名完全相符的优先，再按完整命中的英文标识符数排序，同分保留目录顺序。例如搜索 Agent 时，AGENTS.md 只算部分匹配。静态目录中系列第一篇保留系列锚点，选定分类后由分组标题接替。构建时只在文章索引页的 head 注入 `showsArticleList` 判断。脚本在首屏绘制前标记列表入口，CSS 仅在 `data-static` 阶段隐藏话题图。接管后由路由应用筛选和搜索。分类筛选按需展开，选定分类时展示分类介绍。搜索匹配话题名、方法名、系列名和原有目录字段，`searchTerms` 可补充旧标题和检索词，`aliases` 只填能唯一指向该文的站内称呼。匹配时用 NFKC 统一全半角，忽略大小写和单个字段内的空白。查询按空白分词，每个词都要命中，输入框保留原文。首页总篇数和下线说明直接指向 `?view=list`。有关键词时，文章和 `works` 中的已发布页面使用同一规则，完整匹配项目名、ID 或项目 `searchTerms` 可直达项目锚点。全部分类按项目、文章和交互作品分组展示，实验链接使用 `readingLink`。选定分类后只显示该类文章。搜索页的「问阿橘」用一次性路由状态传递关键词，经过既有的草稿冲突处理，不会自动发送。
- [RSS 订阅](../scripts/article-feed.ts) 与无筛选目录共用 `latestArticles`，只收录 `categories` 中已发布的文章。构建时生成 `/rss.xml`，开发服务用同一生成器，页面头部用 `rel="alternate"` 声明。条目以 canonical 地址作为 GUID，不推测发布日期。`publicationOrder` 在全部文章中唯一，记录发布先后，同批内容按编辑顺序编号。动态时间线继续按 Git 变动记录排序。
- `catalog.ts` 中的 `articleTopics` 与 `articleMethods` 分别定义技术话题和方法。文章用 `topics` 和 `methods` 标注权重，3、2、1 表示核心、重点、延伸。每篇发布文章至少有一个核心技术话题，作品步骤不参与。地图单独按 `topicMap` 编排两行技术节点和两对滑杆。新增文章只影响篇数和匹配结果。展开「全部话题」可访问全部技术话题与方法，站内搜索继续匹配旧称。
- [话题匹配](../src/lib/articleTopics.ts) 直接在浏览器计算，无需请求模型或正文。一个 `topic` 列出全部命中项，两个取严格交集，按权重之和降序排列，同分优先精选，再按目录顺序。两条滑动方向取自 `topicMap.axes`，原有 evidence/tools、experiment/training 的带权链接仍可调整，`mix=0…100` 表示第二个话题的百分比。加权和取正分前三，同分先比较左侧权重，再看目录顺序。`near` 用文章路径去掉 `/posts/` 后的部分定位文章，列出原文和最多两篇共同技术话题的文章。文末从同一份推荐中去掉翻篇、后续系列和「接着读」已列出的文章，没有剩余项时隐藏「相关文章」。推荐按技术权重的余弦相似度排序，方法、搜索词和别名不计分。展开「为什么相关？」可核对推荐依据。
- 悬停或键盘预览不改网址，点按固定，滑块松手时保存比重。浏览器后退时按历史记录键恢复最近 32 个临时预览，文首返回链接带回打开文章时的选择。切换到列表或搜索不会清除已固定的选择。手机上选定话题后，若首篇标题超出屏幕下沿，仅滚动到能读完整标题的位置。悬停和拖动预览不触发滚动。
- [空间背景](../src/component/topics/SpaceSurface.tsx) 横向铺满页面，底层画布随尺寸变化重绘点阵，上层按同一曲面以约 30 帧每秒绘制光点。话题区可见面积低于一半、打开本站幕后、页面进入后台、主动暂停或系统要求减少动态效果时停止逐帧绘制。原生按钮和滑块处理交互，SVG 根据实际控件位置连接选中项与结果中的技术话题。手机上滑块允许纵向滚动，第二个词可从「组合话题」选取。滑动时，图例原位展示排名第一的文章，完整结果列在下方。
- 首页、聚合页和通用分类页复用 [ArticleRows](../src/component/ArticleRows.tsx)。文章链接使用结尾斜杠，避免刷新时重定向丢失历史状态。`articleList` 仅允许当前分类、文章索引或首页的推荐入口。返回时恢复筛选、滚动与焦点。`useHydrated` 区分静态接管与站内切换，避免首次渲染读取历史状态导致标记不匹配。
- 首页问候语和个人介绍下的 [HomeInvite](../src/component/HomeInvite.tsx) 链接到 `/ask/`。助手、技能预览及会话恢复仅在助手页加载。章节提问、引用返回和学习路线均跳到助手页。旧书签 `/#explore=reply` 和 `/#explore=reply-demo` 由布局替换为助手页的同名片段，保留路由状态。版本化分享仍走原解析逻辑。
- 欢迎页的找文章、看项目和介绍 Jay 三个快捷问题都由站内资料直接回答。介绍 Jay 时使用公开简介，并链接到本站与阿橘和面试教练，项目取自 [assistantProjects](../src/content/projects.ts)。[知识快照](../scripts/export-knowledge.mjs) 用首页同一函数导出精选顺序 `featuredOrder`，助手按此顺序返回最多五篇文章。旧快照没有精选信息时引导读者浏览文章索引。

助手页与拆解面板共用 [useComposer](../src/component/chat/useComposer.ts) 和 [输入区样式](../src/component/chat/composer.css)。输入框随草稿和提示语调整高度。可用宽度变化时，下一帧重新测量换行，避免在尺寸监听回调中同步改动高度。中文输入法组字时跳过提交。每个表单独立管理请求、草稿、停止和重试。拆解对话仅随实验实例存在，不读写助手页的会话。手机使用 [useKeyboardViewport](../src/lib/useKeyboardViewport.ts) 监听可视区域的尺寸和位置，仅为焦点所在的区域调整键盘占用空间。

构建后运行 `npm run test:e2e -- reading-index.spec.ts layout.spec.ts` 检查静态内容、按需加载、窄屏导航、筛选和返回。

分类列表在 hydration 后从 URL 的 `q` 参数读取筛选词，并用与全部文章相同的规则筛选已发布文章。从列表打开文章时，路由历史记录关联原分类、筛选条件与文章项，页内返回链接据此恢复筛选并定位原条目。从旧分类 URL 打开的正文仍返回原分类。文章在阅读工具旁显示署名和最近一次正文提交的日期。`ArticleAssistant` 复用动态的 `virtual:recent-articles`，按北京时间区分初版和更新，没有历史记录时省略日期。窄屏先收起分类和日期前缀，手机吸顶后隐藏署名和日期。正文中普通的站内文章链接、系列翻篇和文末推荐通过 `SeriesLink` 传递出处。全站目录、话题与精选可跨分类保留原条目，旧分类页只在同分类内保留。文末的项目、生成说明和 RSS 入口共用一行，空间不足时换行。交互作品只显示生成说明。从项目案例进入时，文首文末返回同一案例，保留对照选项，省去重复的实践和项目总入口。直接打开正文时，文首和文末指向 `?view=list`，文末另有 `?near=` 入口，独立英语文章也沿用同一套导航。系列入口使用统一列表的分类参数与系列锚点。跨页导航等待满 800 ms 时，视口顶部显示 2px 加载细线，读屏软件可读出等待提示。开启减少动态效果时细线保持静止。

## 文章实验与全景图

[站内找文章](../pages/posts/ai/aju-article-lookup.mdx)和[验收动画](../pages/posts/ai/codex-animation-check.mdx)是 AI 应用开发分类下的独立文章。从项目案例进入时，文首按路由状态返回已展开的案例。直接访问仍指向全部文章。前一篇对照表里的重复测试问句不进入索引，结论保留在正文。后一篇的 [OrbitCheck](../src/component/posts/ai/OrbitCheck.tsx) 复用阅读模式和选择控件，仅展示四组本地记录。

[实验样式](../src/component/lab/lab.css) 统一面板、按钮与选中状态，复用全站颜色和控件尺寸。专题样式负责图形布局与数据含义。AI 教程的实验通过 CSS Modules 组合 [workbench](../src/component/panorama/LabControls.module.css)，保留各自的流程图和数据检查区。

[LessonMap](../src/component/lab/LessonMap.tsx) 在读者打开全景图时挂载原生 `dialog`。标题和关闭按钮留在滚动区外。桌面目录与手机工具栏通过 portal 显示同一专题的入口。章节链接与目录共用 [useChapterJump](../src/lib/useChapterJump.ts)，保留阅读参数和来源，先关闭弹窗再聚焦目标标题。

[Playback](../src/component/lab/Playback.tsx) 管理定时步进，手动定位、切入直接阅读、打开另一层全景图或离开标签页时暂停。需要独立中断规则的流式对话和点击回放只复用 `PlaybackBar` 控件。算法实验保留各题的下一步动作和解题提示。

构建后运行 `npm run test:e2e -- lesson-map.spec.ts`，检查五种全景图的窄屏滚动、焦点返回和回放操作。

## AI 通识

三篇的系列名、短标题和顺序来自 [catalog](../src/content/catalog.ts)。[系列导航和篇内链接](../src/component/ArticleSeries.tsx)与页尾翻篇共用当前文章的阅读模式。直接阅读在同系列链接上携带 `?mode=read`，保留章节锚点，离开系列不带模式。静态渲染默认交互阅读，挂载后按网址切换，不写浏览器存储。

[语言模型靠预测下文，怎么还能推理？](../pages/posts/ai/why-ai-is-smart.mdx) 使用现有的阅读模式和回放控件。[实验组件](../src/component/posts/ai/intuition/)只随本篇加载。静态正文保留样本解释、研究出处和结论，实验操作区排除在知识快照之外。文章内的黑白棋由[开局规则](../src/lib/lab/othello.ts)计算，只覆盖两条四手开局，未加载 Othello-GPT。

点击「揭开第一步」或在选读里点击「开始训练」，才启动找票模型的专用 Worker。它在本机分别用一至二步、一至三步的全部样本[训练](../src/lib/lab/ticketTraining.ts)八维循环神经网络，返回六个训练节点的权重及成绩。完成、出错、切到直接阅读或卸载时终止 Worker。[预测](../src/lib/lab/ticket.ts)只读权重、起点与交换编号。手调使用权重副本，不改变成绩或训练记录。两题对照取初始模型的第 56 个参数，第一组训练回放在第 60 轮暂停。接龙按八句样本计数，遮名是手动选择匹配范围。

三行对照与选读共用同一批训练结果。对照固定使用练过三步的第 200 轮参数，与选读里的回放时刻无关。隐藏第一步的分组用穷举验证，遮挡仅作用于读者视图。

[训练曲线和遮挡](../src/component/posts/ai/intuition/SentencePractice.tsx)与[逐块生成](../src/component/posts/ai/intuition/Generation.tsx)共用同一次 Worker 训练的[位置注意力小模型](../src/lib/lab/continuation.ts)。44 句各给出 5 个训练目标，保留阿橘与芝麻互递票或钥匙的 4 种组合。最后一个词块查询位置分数，取加权和并加入最后一块的表示，经 tanh 和输出层预测 14 个词块。保留第 0 至 60 轮的权重快照，曲线逐轮重新生成同一留出句。第 60 轮慢放在写完名字和准备预测物品时暂停。切换阅读模式与卸载时由 [useTraining](../src/component/posts/ai/intuition/useTraining.ts) 释放 Worker。

遮挡只在一次前向计算中将指定位置的分数设为负无穷，softmax 重新归一化，不改变权重快照。猜名字和物品时分别给定原句的前 6 和前 9 块，统计全部 48 种组合中当前一块的命中数，包括 44 个训练样本。八句计数、传话、找票草稿和店规补全独立于模型。找票草稿可单独改写第一步记录和第二步交换，与按实际起点计算的路线对照。

[运费练习](../src/component/posts/ai/intuition/WriteCode.tsx)把选项组合为[受限的运费计算规则](../src/lib/lab/shipping.ts)。从空白处逐行展示，中文与 JavaScript 共用一份选择。四张小票按店规各自预先算好应收。切换店规时替换相应参数和预期值，单独改错程序时保留应收。两种操作都立即重算实收。页面不动态执行输入的脚本文本。

`node --test scripts/ai-intuition.test.mjs` 核对十组种子的四步题结果、遮挡对照、续写的留出样本与语序反例、两条棋谱。构建后运行 `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e -- ai-intuition.spec.ts` 检查交互、回放和直接阅读。改变网络、训练参数或样本后须重新跑实验，对照正文数值和结论。

[猫门认的是阿橘，还是坐垫？](../pages/posts/ai/how-ai-learns.mdx)的[实验](../src/component/posts/ai/learning/)把同一组 RGB 像素画显示为 SVG，并归一化后交给[猫门网络](../src/lib/lab/catDoor.ts)。点击换垫、训练或考试才在本机启动 Worker，从同一随机起点分别训练两套 768 → 4 → 1 的 Sigmoid 网络。每轮用 24 张图的平均二元交叉熵做一次梯度下降，学习率 0.2。回放读取固定座位的第 0 到 40 轮，考试比较两套第 40 轮的参数。8 张考题另设亮度和坐垫搭配。地形图用单个像素的红蓝分量、零偏置和学习率 3。探路时只试 ±0.1，恢复后仍按当前位置的解析梯度更新。换练习册时比较两个权重同为零的起点，和看整张图的网络分开计分。

训练回放在第 2、3 轮停下，放大蓝垫副本在 50% 开门线附近的读数。[反向传播](../src/component/posts/ai/learning/Trace.tsx)在正常、断开和反接三种连接下，先用原位置的导数估计损失变化。读者验证时才在副本上给进入 B 的红线权重加 0.1，重新正向计算。正常和反接还可以改试加 1。合看 24 张的图另用初始网络，给 B 到出口的权重试加 0.01，按猫名比较平均损失。试验都不写入训练记录。直接阅读保留曲线、网络、地形、回传路径与分组对照，不启动训练。运行 `node --experimental-strip-types --test scripts/cat-door.test.mjs` 可复核图像、数值梯度和成绩。

[「鱼」在两层注意力里绕了个弯](../pages/posts/ai/how-attention-works.mdx)用[两层因果自注意力](../src/lib/lab/attention.ts)从八个名词里选下一块。四对名词的 16 道题留出，另 48 道整批训练。读者从任一[实验](../src/component/posts/ai/attention/)首次启动 Worker 后，同一页共享第 0 到 60 轮的参数；各实验独立展开，收起后仍可复用。第一节对比起点和终点，可以展开查看词块编号、第一层收到的数及第二层的首选分数和概率。第四节逐轮回放同一道新题的份额和答案，其余实验独立使用第 60 轮。改左右词块和删词重考只改输入，沿用原标签。挡线只屏蔽第二层的一个位置，再分配份额。交换 K 或借用 V 仅作用于第一层线索词的那一行，第二层照常重算。直接阅读不启动训练。运行 `node --experimental-strip-types --test scripts/attention.test.mjs` 可验证留题、因果掩码、384 个参数的数值梯度和实验结果。

[AI 写完代码，谁来运行和改错？](../pages/posts/ai/how-ai-follows-instructions.mdx)的[七处主线实验和四处选读实验](../src/component/posts/ai/instruction/)独立展开，按需启动同一个 Worker。第一、二节的[代码练习](../src/lib/lab/codeLesson.ts)复用第一篇的 812 参数网络，另用 14 个词块和 22 行练习从头训练。金额与 20 同时出现的两行只作考题。第 14 轮固定前缀改符号，第 60 轮读取逐块生成时每个位置的注意力份额。擦掉或补回题末冒号时用同一份参数重新生成，起笔的两条概率来自全部 14 个候选，遇到分号停止。首屏和直接阅读不启动训练。

第三至六节的[试账助手](../src/lib/lab/checkout.ts)使用同一结构、另一套词表与参数。先用九行例子训练 60 轮，再以同一份参数分别从正常和对调指令的八行示范微调 60 轮，重新初始化优化器状态。问法、店规、回单按固定格式编码。页面分步接收助手生成的请求，核对格式与权限，试算代码模型第 14 轮的判断式。只改内存副本，最多改一次，软件自动复测四张并把会员实收金额交还助手。没有外部推理、脚本执行或落盘。第五张小票可选会员买 9、10、15、19 或 21 元的冷冻鲜鱼。按原店规单独算应收，用第 24 和第 60 轮的修改建议分别试算。展开可核对原来四张的应收、原稿和两份修改结果。三张实收 11 元的对照另用第一篇的运费规则重算，分别保留严格大于、门槛 50、买 19 元三个条件。第 60 轮的小助手只收店规和实收，按提议仅改数字，再用原单核验。搜文件、改比较符的工作记录是手写示意。切换阅读模式暂停自动演示，关闭实验清理定时器。

文末选读沿用注意力实验第 60 轮的名词分布。[接话模型](../src/lib/lab/instruction.ts)单独训练 28 个参数，先拟合四份续文，再比较两组示范。两处偏好实验从正常示范末轮的副本分别出发，对完整回答计算 DPO 损失。固定的名词项在当前模型与底稿相减时抵消，落选的是横线时也成立。投票不上传、不持久化。运行 `node --experimental-strip-types --test scripts/instruction.test.mjs` 复核代码生成、试账、指令、梯度和两种投票结果。

## 全景交互教程

[AgentPanorama](../src/component/posts/ai/agent/AgentPanorama.tsx)、[RagPanorama](../src/component/posts/ai/rag/RagPanorama.tsx)、[SdkPanorama](../src/component/posts/ai/sdk/SdkPanorama.tsx) 和 [StreamPanorama](../src/component/posts/ai/streaming/StreamPanorama.tsx) 各自从所在文章的 MDX 加载。它们把路径、层、源码加载器、导览、实验和分享编码交给 [PanoramaLesson](../src/component/panorama/PanoramaLesson.tsx)。Agent 开场以 R10 记录为例，原生折叠区只收起核对结果，实验和章节链接始终可用。全景用 CSS Module 限定文章宽度，[FlowMap](../src/component/panorama/FlowMap.tsx) 负责泳道、连线与就近定位，[CodeReader](../src/component/panorama/CodeReader.tsx) 负责选行、文件和复制。知识导出保留 RAG 定义和增强实验的说明，排除画布、交互控件和实时状态。[导出脚本](../scripts/export-knowledge.mjs) 直接从流式对话、AI SDK 和 Agent 节点提取两版讲解与知识提示。流式对话原有的六个、AI SDK 和 Agent 各自原有的八个 `#heading-N` 链接指向对应节点，其他节点使用 `#stream-节点ID`、`#sdk-节点ID` 或 `#agent-节点ID`。打开链接时自动切换路径并展开节点。

交互源码使用 Vite 的 `?lesson` 查询，在编译期通过同版本 Shiki 输出文本与颜色。浏览器按需加载当前文件，使用 React 文本节点渲染，静态 MDX 仍走原有 rehype 高亮和 CodeBlock。API 构建会同时携带对应的教学文本。服务端校验课程位置后读取匹配范围，使用现有阅读模式的单次模型流和 chat 预算。详见[实现说明](rag-panorama.md)。

四篇教程均通过 [lessonSession](../src/lib/ai/lessonSession.ts) 在当前浏览器恢复最近的学习记录和最后一次提问位置。浏览器从最多 200 轮中选择近期和相关问答，API 验签后按问题生成摘录。历史在模型输入中最多占 4,096 个 UTF-8 字节，当前步骤的代码、页面实验和本轮问题单独提供。浏览器端保留的签名绑定课程快照、会话 ID 和整轮内容。API 实例共用持久化账本时可跨重启续问，账本不存问答。详见[上下文和隐私说明](rag-panorama.md#阿橘)。普通站点聊天的历史处理保持原样。

[流式对话](../shared/ai/streaming.ts) 的阅读位置与实验参数来自经过校验的 `#streaming=` 片段，分享链接不携带聊天、选行和自动播放。回放进度更新替换当前历史项，查看其他节点会暂停播放。[streamLab](../shared/ai/streamLab.ts) 在浏览器和服务端重建同一组字节、气泡、请求和模拟时间。实验只处理固定样本的 data 事件。代理取消过程为分步模拟，原项目中处理真实请求、心跳、背压等细节的实现保存在 [Day 11 快照](../pages/posts/ai/streaming/)。更新快照时核对 server.mjs 及 public 里的 api-client、sse-parser、chat、store、pricing、ui 六个 mjs 文件，只复制源码到对应的 .txt，保留行号和缩进，更新 streamRevision、课程行号与测试。同步前检查私密信息。

[AI SDK](../shared/ai/sdkLesson.ts) 通过 [sdkView](../src/lib/sdkView.ts) 编解码 `#sdk=` 中的公开场景参数。[LabControls](../src/component/panorama/LabControls.tsx) 提供场景选择、时间线和数据检查，[CodeCompare](../src/component/panorama/CodeCompare.tsx) 复用代码阅读器。手写对照使用 `day11/` 别名，指向已有的流式对话快照。[sdkLab](../shared/ai/sdkLab.ts) 在浏览器与服务端共用题库筛选、评分和会话模拟逻辑。关闭版本检查只影响实验。程序按等级算分，示例等级与纠正结果使用固定样本。时间预算实验独立于实际模型配置和会话实验。

技术版引用 interview-coach 提交 `72eac9a` 的 12 份[源文件](../pages/posts/ai/sdk/)，保留行号和路径，增加 `.txt` 后缀。同步时逐个核对文件与私密信息，更新 `data/questions.json` 对应的 [sdkQuestions](../shared/ai/sdkQuestions.ts)、Schema、代码范围、版本标识及 [sdkTutor](../server/src/sdkTutor.ts) 的调用关系。执行 `npm run check` 检查快照、协议、实验和伴读。生产预览用替身。手动验证真实模型时，在「B 先提交」对 `lib/session-store.ts` 第 64 行问版本冲突，到「提交回执」第 134 行追问，再切换到「回执丢失」核对历史和当前模拟快照。

[Agent](../shared/ai/agentLesson.ts) 的四条路径共享 [agentLab](../shared/ai/agentLab.ts)。浏览器与 API 从已校验的实验参数重建事件、工具路由与报告。回放仅包含已记录的模型响应和工具事件，以及依据循环源码补出的程序检查点。证据内容取自验收摘要和固定样本。调节步数与预算沿用 R1 响应顺序，在停止线截断。R8 回放裁剪组，R9 与 R10 的报告尝试次数独立于循环用量。[agentView](../src/lib/agentView.ts) 用 `#agent=` 保存公开控件，播放开关、提问和所选行不参与分享。

运行 `node scripts/agent-materials.mjs` 从 `scripts/agent-lab/` 和站内助手提取教学源码及公开记录，复用 AI SDK 教程的查题路由。更新时核对记录与样本、私密信息、节点行号和示例结论。脚本不启动模型，`npm run test:checks` 用 `--check` 比较来源。教学文件作为文本发布，API 按节点选取代码。模型和工具不在阅读过程中执行，只有读者向阿橘提问时才发起伴读调用。

[LessonTutor](../src/component/panorama/LessonTutor.tsx) 在明确提问后向 `/api/articles/rag/help`、`/api/articles/streaming/help`、`/api/articles/sdk/help` 或 `/api/articles/agent/help` 发送有界上下文。[streamTutor](../server/src/streamTutor.ts) 只按已登记节点选择文件和行，区分已保存历史、下一次请求和阿橘对话。生产环境下四个入口共用 chat 限额，按课程和源码版本隔离签名及短期缓存，保留 RAG 原签名格式和 SSE 元数据字段 `ragRecord`。本机学习记录分别为 `jay.rag.learning.v1`、`jay.streaming.learning.v1`、`jay.sdk.learning.v1` 和 `jay.agent.learning.v1`。

## 交互作品与历史链接

[六场演出](../pages/posts/algorithm/Index.mdx)共用一份[节目数据](../src/lib/lab/festival.ts)，把换票、回溯和最高分放在同一页。[旧链接映射](../scripts/article-redirects.ts)将三个旧入口分别定位到第 1、4、7 节。浏览器根据原书签的章节号换算新位置，保留查询参数。旧学习计划按对应目标恢复。

合并后仍有正文的其他作品继续支持旧链接，包括 JavaScript、Vue 和英语的历史分章。撤稿和没有替代内容的旧章由 [enrich-html.mjs](../scripts/enrich-html.mjs) 输出独立的 `noindex` 下线说明，提供文章和项目入口。这些地址不进入 MDX 路由、文章索引或知识快照。

## 会 Vue，怎么写 React？

关闭脚本时保留对照代码、两版正文与全部学习路线，隐藏需要操作的控件。

[教程](../pages/posts/frontend/react-for-vue.mdx)在「前端开发」下，六章正文和生态地图使用同一套标题锚点。Vue 的第 5 章和 AI SDK 的「接收回复」分别链接到第 1、6 章。[Lesson](../src/component/posts/react-for-vue/Lesson.tsx)在首次挂载后读取 `?level=deep`，切换时以当前练习或可见段落校正位置。两版共用组件实例，工具栏分享只写版本和章节。讲解与代码在构建时生成，保留两版正文供检索。速查、实验操作与用户输入不导出。

[实验](../src/component/posts/react-for-vue/Experiments.tsx)在读者猜测或揭晓时更新两组 React state，并按需加载点击专题的 Vue 计数器。数量与 Vue DOM 来自实机，React 队列和助手页按钮条件用教学推演。更新助手页 `ChatWorkspace.tsx` 的 `busy` 和 `sendLabel` 时核对第 3 章的节选。第 6 章的 SDK 代码是简化阅读示例。

[练习](../src/component/posts/react-for-vue/Practice.tsx)里的受控表单、按会话保存的草稿和答题结果只存在于组件状态中。订阅练习通过子组件的 Effect 和清理函数记录最近六次连接变化，切换 ID 更新依赖，离开会话卸载子组件，全程不建立网络连接。第六章的按钮自测按简化示例计算四组结果，不含助手页独有的 `pending`。

[本地对话框](../src/component/posts/react-for-vue/Chat.tsx)的两个会话独立维护草稿、最近三轮问答和定时器。切换会话只隐藏另一边，停止、结束或离开页面会清理相应定时器。仅使用固定的库存、价格和工具超时样本，不调用聊天 API，不写浏览器存储。构建后运行 `npm run test:e2e -- react-for-vue.spec.ts` 核对版本切换、速查、章节定位、状态隔离和停止后不再追加。

[动手写](../src/component/posts/react-for-vue/play/Workshop.tsx)只在主动打开时加载编辑器和六章练习。恢复进度不会自动运行草稿。正文、分享链接、站内检索和 AI 追问均不读取代码。编辑区是原生文本框，同字体的行号层跟随软换行和滚动。正文代码继续使用构建期高亮。

[练习进度](../src/component/posts/react-for-vue/play/useProgress.ts)在挂载后读取 `localStorage`。键名前缀为 `jay-react-for-vue-v1:`，`basic` 和 `deep` 各自保存最近章节、最近练习、每题代码、上次编辑位置、自动运行偏好和手动完成标记。只有链接未指定版本和章节时才恢复 `level` 偏好。输入时同步写入，空白和编译错误的草稿也保留，重置后使用当前起始代码。从 Agent 部位进入时优先定位该部位。确认清空只移除当前版本的记录。隐私模式不读写记录，存储异常时改用页面内存并提示复制。预览内部状态、对话内容和日志不持久化。

[编译器](../src/component/posts/react-for-vue/play/compile.ts)在独立 Worker 中使用仓库锁定的 TypeScript 转译 TSX，提供语法诊断，不在浏览器运行项目类型检查。首次使用按需下载编译器，约 1 MiB gzip。输入暂停 400 毫秒后编译，按请求序号丢弃过期结果。语法错误保留原预览，切换版本、关闭或离开会终止 Worker。编辑上限 20,000 个字符。

[预览构建](../scripts/react-preview.ts)使用本地 React 和 React DOM 打包独立脚本。每次成功编译后重建仅允许脚本的沙箱 iframe，无同源权限。固定的 srcdoc 和内容安全策略先加载，编译产物通过消息送入该帧，由帧内脚本执行。专用 MessagePort 只传回状态、错误和日志。默认拒绝加载外部资源，禁止表单提交，模块仅提供 `react`。循环计数保护用于常见误写，无法保证任意代码的资源消耗上限。不要用它运行不可信代码。

修改题目后用 `node --test scripts/react-editor.test.mjs` 检查两种难度的起始代码和参考答案。构建后运行 `npm run test:e2e -- react-editor.spec.ts react-for-vue.spec.ts` 检查真实预览、编译错误恢复、手动运行、窄屏布局、会话隔离与延迟回调。

[源码伴读](../src/component/posts/react-for-vue/SourceGuide.tsx)从聊天操作或部位菜单选中主题。当前来源、主题、步骤和两边的聊天状态分别更新。流式计时器和迟到重放共用 `receive`，每次接收先检查轮次编号、停止标记和完成状态。阅读时只有显式操作会定位源码，收到片段不会抢走焦点。

[导读配置](../src/component/posts/react-for-vue/guide.ts)限定了本页组件和助手页的三个前端文件。Vite 的 `lessonSource` 插件在构建时生成 `virtual:agent-source`，通过 [agent-source.ts](../scripts/agent-source.ts) 用 Shiki 对整份文件分词，校验还原文本，按唯一标记定位。优先匹配整行，否则匹配行内片段。缺失或歧义会中止构建。每个步骤只导出目标行、前后各至多四行、起始行号和文件内容摘要。修改这些文件时可运行 `node --test scripts/agent-source.test.mjs` 检查定位与复制文本。

离线伴读题随操作切换。源码上下文中的 [AI 追问](../src/component/posts/react-for-vue/AskLine.tsx) 单独按需加载，读者提交后用现有单轮传输访问 `/api/chat`，引用第六章并发送选中行、位置和本次问题。关闭时中止回答。练习的会话记录、草稿和之前的追问不会随请求发送。

<a id="一次点击是怎样变成画面的"></a>

## 一次点击后的三个时刻

[跨教程专题](../pages/posts/frontend/click-to-screen.mdx)与浏览器教程同属前端开发，分类导航按目录显示已发布文章。JavaScript 第 14 个锚点、Vue 第 5 和第 8 个锚点、浏览器第 26 个锚点旁的入口共用 [ClickEntry](../src/component/posts/click/Entry.tsx)。站内进入时用路由历史返回原文。直接访问和分享不附带来源。

[回放](../src/component/posts/click/replay.ts)用 `?replay=实验.条件.步数` 和章节锚点定位。恢复前校验相邻数量、更新方式、结算选项和步数上限，忽略无效参数。只分享当前实验的输入与位置，不传入测量结果。回放共用算法实验的播放器，切到直接阅读或离开页面时清理计时器。

[计数器](../src/component/posts/click/record.ts)在交互模式下动态导入 Vue，在独立 DOM 容器中记录每次写入及 nextTick 后的值、文字和 onUpdated 次数，采样后卸载。队列、屏幕和结算过程为教学示意，订单不联网。构建后运行 `npm run test:e2e -- click-to-screen.spec.ts` 验证入口、回放、对照实验、分享与阅读切换。

### 拆开眼前这个元素

[商品行](../src/component/posts/dom/LiveTree.tsx)有独立的 Vue 挂载点。点击专题在交互模式加载计数器，树遍历实验在选中订单后加载。打开观察或切换到真实内容时才加载[观察面板](../src/component/posts/dom/Inspector.tsx)。只从这行商品或树遍历开头两段的固定容器读取元素，最多向下两层，每层每个父元素最多取两个允许的子元素。文字并入所属元素，两个段落按顺序标为 p₁ 和 p₂。

MutationObserver 跟随局部文字和子节点变化。只有新旧数字来自同一个 b 元素时才提示文字变化。ResizeObserver 跟踪当前元素的尺寸，高亮用轮廓线。收起、切到直接阅读或离开时释放观察器、高亮和事件监听。切换遍历对象时暂停播放，保留各自位置。

[入口参数](../src/component/posts/dom/route.ts)支持 `?dom=article#heading-1` 和 `?dom=soda.5.bfs.3`。后者只传数量、观察或遍历方式及步数。新页面重新读取本页元素，不接收选择器和正文。进入跨页链接前用 replaceState 记录当前位置，后退能找回订单。构建后运行 `npm run test:e2e -- dom-tree.spec.ts` 验证节点更新、同一步比较、往返与阅读模式。

<a id="浏览器的底层逻辑"></a>

<a id="浏览器渲染网页时做了什么"></a>

## 从 HTML 到像素，浏览器的渲染流程

[浏览器教程](../pages/posts/frontend/rendering.mdx)保留原正文地址、两张插图与 heading-0 到 heading-25 的含义。heading-26 新增 DOM 与画面时差，Vue 与 JS 直接链接到这里。分类导航从目录计算，只有一篇已发布文章时直接打开它。前端开发的分类页仍可从正文返回，五个待写条目继续由目录维护。

[实验组件](../src/component/posts/frontend/)复用汽水插图、文章目录、章节锚点和阅读开关。带 ?mode=read 和章节片段的首次访问，在折起实验后重新定位标题。切换阅读方式保留本页选择，停止推进隐藏的回放。实验用 data-knowledge-exclude 排除，重要结论、示例和两张静态图保留在正文。页面末尾使用现有 ExploreEntry 打开文章构建记录，标题观察只在选中后读取布局，退出或离页解除订阅。

开场位移来自按钮和原位标记的相对位置，布局卡用 ResizeObserver 跟踪尺寸。读写对照对同一批独立元素执行两种操作，耗时包含最后一次几何读取。加载模型按 100 ms 一格推演头部两份外部经典脚本，首屏取示例商品已解析、样式表就绪且主线程可用的时刻。绘制分层、合成路径和屏幕回放仅作示意，综合实验按示例条件给出相对压力档位。构建后运行 `npm run test:e2e -- browser-rendering.spec.ts` 检查桌面、手机与窄屏。

<a id="简明javascript"></a>

## 简明 JavaScript

`pages/posts/js_core/Index.mdx` 是 JavaScript唯一的已发布正文。主线依次使用 `heading-21`、`heading-22`、`heading-24`、`heading-25`、`heading-23`，保留相册原锚点。`src/component/posts/js-core/Studio.tsx` 让开头的换围巾、换猫操作与闭包一节共用本页的两个计数器，离开文章即重置。相框只在按下快门时更新，取景器跟随当前场景。翻面实验独立改变条件，用字符串、对象引用和闭包重算三份描述。`StudioArt.tsx` 用本页的 SVG 画出场景与成片。相册与选读区共用 `Likes.tsx` 的本地请求模型。实验与阅读开关用 `data-knowledge-exclude` 排除，静态正文保留示例、推导和答案。`?mode=read` 隐藏操作并展示原场景的三张照片，同页切换保留选择并暂停播放。

选读区按四个问题分成独立的 `details[data-chapters]`，可单独引用的追问再嵌套一层。七个主题的实验和点赞回放沿用原来的 `heading-1` 到 `heading-20`。`ArticleHeadings` 在开合时更新目录和滚动定位范围。「一个赞里的 JavaScript」从点赞一节起显示在目录旁或顶部。章内跳转和 `FurtherReading` 共用 `expandChapter`，打开目标上方所有章节，兼容旧链接、学习路线和文章引用。知识快照仍包含选读正文。

点赞实验用两个本地对象和原生 Promise 模拟请求，读者自己控制翻页和回复时机，对比回复时读取 current 和点击时保存对象两种做法。按编号读取的做法在正文解释。选读区可以控制两次请求的回复顺序，回放每次读取 current 的时机。作用域声明和并发耗时采用固定示例。`src/component/posts/event-loop/` 的照片实验用微任务与一秒定时器对比两次 DOM 写入和屏幕绘制。两道顺序题直接在正文 Shiki 代码上标出当前行，支持逐步推演和浏览器原生回调验证。更改示例换行时同步核对 `EventLoopSequence` 的行号。题内点拨调用 `/api/articles/event-loop/help`，服务端用预设题目 ID 查找已发布的原文章节，并将限定长度的推理交给模型。模型请求失败时界面标明作者提示来源，离线判题和正文解析在浏览器本地完成。

`shared/ai/chapters.ts` 让学习路线沿用七个旧标识，页面链接和文章引用统一指向 `/posts/js_core/` 的章节。`scripts/article-redirects.ts` 与开发服务器、构建脚本共用跳转表。兼容页面标记 noindex，由浏览器转换旧章节片段并保留查询参数。没有脚本时仍能到达对应章节。两条历史空白 URL 保留 reserved 状态。

<a id="vue-的底层逻辑"></a>

## Vue 是怎么更新页面的？

Vue 分类直接展示[单页教程](../pages/posts/vue/Index.mdx)。独立正文可以出现在技术文章的分类导航里，仍须是该分类唯一的已发布条目。原六篇正文从目录移除，[旧地址映射](../scripts/article-redirects.ts)复用语法教程的开发转发和静态兼容页。学习路线和检索引用统一指向单页锚点。学习目标可带可选的 topic，明确提到 nextTick 或 SSR 时分别从第 5、7 章开始。

[实验区](../src/component/posts/vue/)由 React 管理，首屏、依赖图、首屏加载时间线和回放使用教学模型。为验证 key、nextTick 和组件生命周期，直接声明锁文件已有的 Vue 3.5.27。本页挂载后动态加载 Vue 运行时，在三个独立容器中执行实验，退出时分别卸载。Vite 插件在构建时通过 vue/compiler-sfc 编译两份固定模板，页面只获取输出字符串。构建后用 `npm run test:e2e -- vue.spec.ts` 检查桌面和手机操作、全景图与兼容链接。

<a id="英语语法的底层逻辑"></a>

<a id="英语语法的逻辑"></a>

<a id="英语长句怎么拆又怎么写"></a>

## 把英语长句拆开读，再合起来写

「英语语法」从目录直达[单页正文](../pages/posts/english/grammar/Index.mdx)。布局省略重复的分类返回链接与翻页，保留文章目录、章节复制和阅读工具。构建时从 Vite manifest 取得该独立页面样式并链接到静态 HTML，让浏览器在定位章节前按最终尺寸排版。

[交互例句](../src/component/posts/english/Grammar.tsx)复用 [Reading](../src/component/posts/js-core/Reading.tsx) 和 `lessonMode`。初次渲染与静态输出一致，`?mode=read` 在接管后隐藏练习，保留开场原句、邮件、生词提示和选读，直接展示合写乘车提醒的过程。关键对照和检索证据写在 MDX，按钮和操作提示不进入知识库。章节用 [Heading2](../src/component/HeadingAnchor.tsx) 显式保留原有主题锚点。修饰关系排在简单句之前，前两节依次为 `heading-2` 和 `heading-1`。学习路线从修饰关系开始，练习仍指向 `heading-6` 的语态切换。

例句选择由组件局部管理。两处英文回复使用无表单的文本框，切换阅读模式时隐藏文本框并保留草稿。练习不读写浏览器存储，不接入 API，不判定自由回答对错。选读和参考回复使用原生 `details`。时态实验在同一帧对照时间视角，习惯和经过在独立例句中比较。邮件先问取消日期，可切换到原定开会日期或继续拆解两层主干。车次练习先给出两个时间，合成的英文留在参考回复中。

拆句时用 `phrases` 标出会移动的词组，需优先留在同一行的词用 `together` 组合。[Sentence](../src/component/posts/english/Sentence.tsx) 在 React 更新前后测量实际排版，按阅读顺序匹配保留的词组。新词出现时，中文说明和时态拆解随它淡入。只换位置或改变高亮时，说明在变化途中接上。说明换行时平滑调整高度。旧词和旧说明只在辅助技术忽略的图层里淡出，复制和朗读直接使用新内容。连续操作和离页会取消前一次动画，系统开启减少动态效果时跳过动画。

练习说明用 `strong` 标出与例句金色对应的英文，用 `em` 标出薄荷绿对应的英文。只有当前例句里对应颜色的词或词组会和说明同步亮起。比如后一个 very 对应 slowly，前一个 very 不跟着亮。已经去掉的词、尚未加上的词和举例对比的旧写法保留普通文字。练习的移动、淡入和高亮共用 `pace`，与七张自动播放卡片的计时分开。

各章要点穿插在故事里。[Ink](../src/component/posts/english/Grammar.tsx) 将 MDX 中的标题、例句和中文说明静态渲染为七张卡片。英文例句和说明中的 `em`、`strong` 按出现顺序一一对应。每段说明比上一段晚 3.5 秒开始，关键词在段内错开 1 秒，每处笔迹持续 5 秒。两段共 9.5 秒，三段共 13 秒。卡片高度保持不变。

交互阅读时，IntersectionObserver 观察卡片中心点。首次进入视口高度的 45% 到 55% 区域时自动播放，视口大小变化时重新计算触发区。右上角的环形箭头只重播本卡的动画，手动播放后不再触发本轮自动播放。直接阅读、减少动态效果或缺少 IntersectionObserver 时保留静态标记并隐藏按钮。

[旧地址映射](../scripts/grammar-redirects.ts)在开发时由 Vite 转发，静态站点在生成正文后输出带 noindex、canonical 和跳转目标的兼容页。旧地址不在内容目录中。更改章节时一并检查跳转、学习路线、检索证据和页尾回看链接。构建后运行 `npm run test:e2e -- grammar.spec.ts` 检查交互与书签。

## 本站幕后

[本站幕后](../pages/inside/Index.mdx)是独立页，元数据在 `standalonePages`。文章节选使用同一段 createCounter 和现有 MDX 编译管线，SidePages 输出技术全景、默认预览和全部 96 问。关闭脚本仍可逐组展开原生 details、查看源码。

[首页工作台](../src/component/HomeActivity.tsx)和探索列表共用 [InsideLink](../src/component/InsideLink.tsx)，只提供页面链接，不在入口处加载问题库。首页链接位于动态折叠区外，先打开「本站与阿橘」的检索实录，保留进入技术全景的链接。悬停或键盘聚焦期间暂停摸头、喂鱼提示，转头只改变本地姿势，正在播放的互动优先。探索列表在首页、文章、技能、问答页分别定位到技术全景、`highlight`、`curves`、`stream`，在本站幕后自身隐藏该入口。项目页和助手概览卡也可进入。

- [技术全景](../src/component/inside/Panorama.tsx)从 [techMap.ts](../src/component/inside/techMap.ts) 读取四组技术及两条演示的步骤。进入单项体验用 `?tech=highlight`，分步演示用 `?journey=article&step=5` 或 `?journey=answer&step=3`。切换步骤替换当前历史记录，进入示例后可从顶部继续演示。[SiteFlow](../src/component/inside/SiteFlow.tsx) 在全景和问答第一步复用网页与知识库分支，`?recap=1` 回顾搭建顺序。技术的运行环境和选型说明、每一步的当前环境也由 techMap 维护。手机可按功能或运行环境定位技术，跨环境的技术可在两处找到。全景按发布、访问、提问三个时刻播放，演示中用方向标记静态网页、API 请求和 SSE 回复。章节提取动画回放构建过程，不在提问时重新读网页。
- [全景状态](../src/component/inside/useSiteFlow.ts)按发布、阅读、提问定义分步序列。点击全景中的技术名会暂停并定位到主序列的对应时刻。附加技术复用已有环节，按环境选择时区分 React 的静态渲染和水合，以及 SSE、AI SDK 的两端。播放进度的动画结束事件推进游标，图中的产物、技术列表和说明由同一环节派生。暂停、打开[示例数据](../src/component/inside/PacketSheet.tsx)、技术目录、探索或切到后台时冻结播放。手机只保留阶段技术和目录入口，手动步进只播放当前步骤的动效，不推进游标。
- [全景连线](../src/component/inside/FlowWire.tsx)根据当前环节、故障和恢复状态选择技术项及目标。ResizeObserver 更新桌面两侧或手机底部技术项到图内目标的路径。减少动态效果时保留连线和断点，关闭装饰动画。
- [对比实验](../src/component/inside/ComparisonLab.tsx)复用全景的环节和原稿。SidePages 示例比较初始 HTML 与 JS 接管后的状态，点赞只在两张示例卡内有效。SSE 对照共用一份文本和四步本地时钟，查看数据或切到后台时暂停。BM25 在[三个节选](../src/component/inside/rankExamples.ts)中用相邻汉字对标题和摘录做简化排名，改稿时只引用当前稿件。示例回复预先编写，分数不代表服务端全站索引的结果。查看原文后返回同一历史记录会恢复问题与模型开关。[本次提问](../src/component/inside/useEvidence.ts)按原稿版本保存问题和千问开关。BM25 详情按实际参与评分的字对合并高亮。切到 SSE、全景、数据详情和故障验证时复用同一个命中章节。开启千问时传输示例讲解，关闭时传输原文摘录。全景可原地恢复千问。改稿后默认使用新稿，独立的临时故障仍随实验退出清除。
- [关掉试试](../src/component/inside/CapabilityLab.tsx)在原位切换操作区，[FlowDiagram](../src/component/inside/FlowDiagram.tsx)保留三个环境和数据路径。从阶段总览进入时提示建议。从具体技术进入会直接关闭对应能力，退出回到原来的暂停位置。两种入口都由读者手动执行验证操作。手动验证后恢复时保留原稿和本地点赞快照，重新发布、点赞或重发同一问题后才能对照前后。切换对比只改变展示，退出时丢弃故障、对照快照和未发布标题，已发布标题和本地点赞沿用本次演示的内存快照。
- [原稿编辑](../src/component/inside/Manuscript.tsx)只接受纯文本标题和一句正文。确认后留在该次演示的内存快照中，地址栏和路由状态不带正文。HTML 预览转义输入，固定代码仍在构建期高亮。改稿新增本地问答选项，与本站已发布的三组样本分开。查看资料可对照简化 HTML 和提取示意，不执行用户输入，不发送模型请求。
- [文章演示](../src/component/inside/ArticlePreview.tsx)复用 MDX 编译好的高亮代码和 createCounter。静态阶段拦住示意点赞，接管后再更新计数。请求时序为示意。[问答演示](../src/component/inside/AnswerPreview.tsx)使用检索测试核验的三个问题和原文节选，回复、模型不可用与 SSE 分段均在本地演示，网址只存预设选项。演示内切换步骤和往返示例时，通过路由状态里的 `insideVisit` 复用 `useTrial` 的本地快照。重看时另起一次记录，仅带入已确认的原稿。分段播放尊重减少动态效果的设置，打开探索暂停，离开步骤清理定时器。
- [scenes.ts](../src/component/inside/scenes.ts) 把选区关联到 [inventory.ts](../src/component/inside/inventory.ts) 的问题 id。每条问题保留稳定编号与分享地址，按用途归入八组。一个问题可以关联多个部位，例如文章日期与项目事件。用 `?spot=highlight` 定位示例，`?item=highlight#parts` 直达问题，`?q=Shiki` 恢复搜索。接管完成前只用静态默认值。原来的 `?part=stream#lab` 与 `?part=react#machine` 仍可直接进入按需加载的实验和博客机。
- [Scene](../src/component/inside/Scene.tsx) 用 ResizeObserver 保持一条标注线的位置。窄屏改用上下排版。[Reading](../src/component/inside/Reading.tsx) 通过 MDXProvider 注入演示用的 pre，复用站内代码样式。看 HTML 时读取已编译节点的标签文本。复制仅预览，不写剪贴板。真实文章仍由 CodeBlock 处理。点赞复用原文计数器。
- [首页、问答与构建示例](../src/component/inside/Samples.tsx) 复用签名、CatFace、lookAt 和 DeskCat。动态列表、工作状态、对话增量与发布文件名为本地示意，不订阅线上状态或调用聊天接口。点回放后才启动计时器，离开目标或打开探索时停止或暂停。
- [Inside](../src/component/inside/Inside.tsx) 按 `chapters` 组织五个栏目和 16 个示例。每页只突出一处，另列同页的其他操作。69 个选区对应 67 个问题。找文章示例中的 [话题排名](../src/component/inside/Catalog.tsx) 复用文章页的权重、排序和查询参数，保留混合比例或严格交集。扩展示例各自按需加载，不在默认阅读示例中加载编译器、图表引擎或沙箱。
- [找文章](../src/component/inside/Catalog.tsx) 与文章索引共用已发布目录、搜索匹配和页面元数据，筛选条件只在打开索引时带过去。[图表与公式](../src/component/inside/Figures.tsx) 与[算法回放](../src/component/inside/Algorithm.tsx) 共享二分查找的例子，两个小型 MDX 片段复用编译期 KaTeX 和 Shiki。表格、Mermaid、图片预览和播放器复用原文组件或 Hook。
- [动手写](../src/component/inside/Editor.tsx) 在手动运行时才启动教程的 TypeScript Worker 和隔离的 iframe，草稿只存在于示例组件内。[拆开看看](../src/component/inside/Inspect.tsx) 在局部面板中复用转头计算、真实源码与分享校验。[回复实录](../src/component/inside/Trace.tsx) 读取已有公开样本，不访问用户对话。[发布检查](../src/component/inside/Checks.tsx) 使用示意数据及本站的共享脚本预算，不触发真实发布。
- [技能与项目](../src/component/inside/Connections.tsx) 复用技能图谱连线、在用工具关联和项目截图预览。[长文阅读](../src/component/inside/Layout.tsx) 用原文两张插图和容器查询演示排版，手动控制图片是否可见，不修改网络条件。
- [一次点击](../src/component/inside/Cart.tsx) 在独立容器挂载 Vue，比较写入时和 nextTick 后的 DOM，用 MutationObserver 观察同一数量节点。卸载时断开观察并清理实例。算法全景通过 Portal 打开原生 dialog，选择步骤时暂停播放，关闭后归还焦点。
- [写消息](../src/component/inside/Compose.tsx) 复用 useComposer、StreamingMarkdown 和 CodeBlock。只播放固定片段，停止会取消计时，输入不出页面。代码块的复制按钮与真实回复一样会写剪贴板。[打开网页](../src/component/inside/Loading.tsx) 以示意图比较加载顺序，点击核对时才读取并校验 /posts/js_core/article-trace.json，开发环境单独标记上次构建的 HTML。
- [技术索引](../src/component/inside/PartsIndex.tsx) 在展开的问题里显示一个操作提示。余下 29 问中，17 问直达原文，5 问打开探索面板，4 问进入站内功能，3 问链接到具体架构章节。入口与提示就近维护在问题的 `target`，原文链接随静态 HTML 输出，构建检查目标锚点。见[逐项取舍](./inside-scenes.md#原文实验和拆开看看)。
- [示例讲解](../src/component/inside/Scene.tsx) 和技术索引共用 [TryIt](../src/component/inside/TryIt.tsx)。选区的 `next` 只填问题 id 和当前动作，`nextSteps` 按问题去重，优先显示当前动作。展开后才渲染同页中操作相关的入口。原文实验的提示只通过路由状态传递，直接访问原文章节保留默认工具栏。转头和连线示例用 `experiment` 目的地把当前参数传给探索面板，沿用分享链接的实验副本初始化逻辑。面板修改不写回示例。从幕后页打开本地面板时增加一条同地址的浏览记录，返回时先关闭面板并归还焦点。
- [全景教程](../src/component/panorama/PanoramaLesson.tsx) 的 `#lab-路径名` 只选择已有实验路径，例子有 `#lab-mcp` 和 `#lab-speed`。章节锚点前加 `?view=code` 可展开该节点默认步骤的源码并定位到代码区。链接不写入阅读偏好，原有分享快照仍按自身参数还原。普通章节保留节点讲解。Agent 和 RAG 在全景图前共用 `opening` 区域，各用一个原生折叠入口核对工具记录或引用。图书馆例子使用 `ragLab.replay` 的模拟数据，T03 排名数据与环境取自 `scripts/rag-lab/results` 的本地实测，两者单独说明。首页示例和技术索引都不导入教程播放器。
- [Workbench](../src/component/inside/Workbench.tsx) 复用文章的计数器，静态 HTML 对照只切换局部样本。构建记录按点击加载并校验，缺失时保留原文。下载量来自[历史实测](./assettally.md)。提问摘录放在 [evidence.ts](../src/component/inside/evidence.ts)，`test:retrieval` 会核验实际首条命中。
- 五件零件的装配状态由 Workbench 持有，切换部件保留计数和选项。[assembly.ts](../src/component/inside/assembly.ts) 统一管理 SVG 坐标、按钮位置和吸附范围。[useAssemblyDrag](../src/component/inside/useAssemblyDrag.ts) 用 Pointer Events 捕获拖动，移动时只预览，松手才提交。取消、失焦或放错槽都保留原状态。按钮和拖放共用拆装逻辑。[小屏幕](../src/component/inside/Screen.tsx) 模拟局部功能，拔卡不会移除已发布的页面、卸载本站 React 或请求模型。
- [Reply](../src/component/inside/Reply.tsx) 区分固定教学事件与 [publicReply](../src/lib/ai/publicReply.ts) 的站内直达实录。播放中打开探索会暂停。Vue 在插入后动态导入，卸载时销毁实例。训练复用 AI 教程的 Worker，离开后终止。展示页不用聊天接口。
- `npm run test:checks` 核对源码文件、编号、文章和摘录。构建后运行 `npm run test:e2e -- inside.spec.ts`，覆盖机盖、鼠标和触屏拖放、取消、键盘装配、计数、来源、索引、回放、Vue、训练、无脚本阅读和窄屏访问。

## 拆开看看

### 入口与生命周期

`Layout` 持有打开探索的触发元素。导航栏和按需显示的助手卡片通过 `ExploreEntry` 打开同一面板。面板随布局跨路由保留，退出后尽可能把焦点还给原入口。只有用户点击后才加载 `ExploreHost` 及 CSS Module。组件加载失败由独立的错误边界处理，正文和助手页对话仍可使用。面板通过 Portal 挂在正文外，静态渲染和文章知识导出不包含实验内容。

选取时编号按钮覆盖目标，选中后辅助层放行原站交互。观察面板订阅当前实例，离开观察、收起面板、实例卸载时释放订阅。实验和源码页不绘制实时选区。目标所在的滚动容器、视口及元素尺寸变化会触发定位更新。桌面右侧留出面板空间，窄屏显示底部抽屉。手机对话期间限制抽屉高度，保留原对话的停止入口。

### 静态主题与运行实例

功能实验、回复拆解与文章生成复用 [ViewSwitch](../src/component/explore/ViewSwitch.tsx)，各自维护视图和切换时的清理逻辑。回复和文章的步骤条、当前步骤、已访问状态共用 [Journey.module.css](../src/component/explore/Journey.module.css)。构建后运行 `npm run test:e2e -- assistant-ui.spec.ts explore.spec.ts chat-flow.spec.ts article-flow.spec.ts`，覆盖草稿隔离、键盘操作、面板展开与收起、观察和回放。

- `shared/explore/features.ts` 是可序列化的功能目录，包含稳定 ID、功能版本、说明、控件限制和源码说明。文章及技能信息仍由原目录维护。功能 ID 也限定了视图适配器和注册目标的合法取值。
- `src/lib/explore/targets.ts` 仅在 Effect 中登记已挂载的 DOM 实例，每次挂载都有新实例号。通过 `useSyncExternalStore` 订阅列表变化。前端观测探针在现有事件处理程序中发布读数，选中时每 100 ms 至多更新一次数字面板。高频指针数据只在探针有订阅者时采样。读数留在本机内存中。
- 同一主题可以来自不同实例。助手页预览提供列数和卡片宽度，技能画布提供缩放和平移。原目标消失时优先切到同主题的可用实例。没有实例也可打开独立实验，不会强制结束对话或修改图谱的列表模式。
- `src/component/explore/ExperimentView.ts` 只登记受控的动态导入。实验组件和源码文本各自按需加载。源码来自显式列出的纯计算模块，使用 Vite 的 `?raw` 构建为文本，由 React 转义展示，不支持根据输入读取任意文件。

### 实验、动作和接入步骤

1. 在功能目录增加稳定 ID、说明、控件和源码描述。参数含义或可用范围发生不兼容变化时提升功能版本。当前支持滑块、枚举和开关。
2. 在生产组件用 `useExploreTarget` 注册稳定的目标 ref，从已有的布局或输入回调发布公开数值。按组件生命周期注册，避免向外暴露内部 React 状态、请求正文和 DOM 之外的敏感信息。
3. 在 `src/component/explore/` 增加实验视图，并在适配器表登记组件与明确公开的源码模块。小猫共用 `catMotion.ts` 和 `CatFace`。图谱实验用单条曲线解释助手页首排和完整图谱通用的 `skillCurve.ts`，助手页下排的避让路径仍由原组件计算。
4. 通用控件和实验直接拖动都经 `src/lib/explore/experiment.ts` 执行动作。一次连续拖动复用同一个手势标识，最多保留 20 步撤销记录。切换面板标签保留参数与历史，选择新主题或退出时释放会话。对比模式随参数一起保存和撤销。光点在切换标签时保留，不进入撤销历史。
5. 用 `scripts/explore.test.mjs` 验证参数、默认值和错误输入，用 `tests/e2e/explore.spec.ts` 检查真实操作、退出、动态加载和路由切换。交付前运行完整检查。

`shared/explore/actions.ts` 声明本地动作请求。调用方提交主题 ID、功能版本、实验会话和预期修订号，执行器拒绝不兼容或过期的请求。批量参数全部通过类型、取值范围和步长检查后才提交，回执包含变更前的值和提交后的状态。Agent 的预览和确认也通过本地执行器。服务端不能提交动作、自动导航或安排持久化任务。

### M3 实验快照和变化说明

实验执行器记录最近一次有效操作及操作前的完整参数。同一手势的多次更新保留第一次更新前的值，撤销、重做、恢复也更新这份记录。原版与当前的差异、上一步与当前的差异分别计算。修订号统计参数和对比操作，光点与来源视图也参与上下文变化判断。

`shared/explore/context.ts` 对请求的可选 `explore` 字段做严格校验。检查主题版本、实例类别、视图、修订号、操作名、输入范围及两套完整参数。服务端从功能目录读取原版参数、设计说明和源码文件名，使用 `shared/explore/facts.ts` 中与实验视图共用的坐标变换和计算函数，在同一输入下重算原版、上一步与当前结果。输入由浏览器提供，只能代表用户提交的实验快照，不能证明真实操作历史。添加案例时需要一并扩展实例类别、输入校验、效果计算和对应测试。

### M4 上下文讲解

`ExploreChat` 首次选中「问助手」时加载，复用助手页的 AI SDK transport、SSE 校验、Markdown 与错误提示。对话存于当前面板的内存，实例更换时重建，卸载时停止请求。每次发送绑定快照，切回实验再修改时保留原回答和提问时的结果摘要。重试复用原快照，新的追问带上当前快照。正文、DOM、真实指针流与助手页会话均不进入快照。

`POST /api/chat` 收到有效快照后默认走只读讲解分支。讲解复用模型配置、历史预算、超时、并发槽和中断机制，系统提示提供当前实验的事实与说明，不注入个人资料和全站检索结果，不提供工具调用。源码讲解依据计算结果、文件名与设计说明，不读取任意文件。没有快照的助手页请求仍走原来的助手流程。

### M5 受控演示

1. 拆解面板在 `POST /api/chat` 中同时提交 `explore` 快照和 `agent: true`。助手页仍使用原助手。模型只声明无执行函数的 `proposeExperiment`，限制为一个模型步骤，工具参数流不转发给界面。普通讲解沿用原文本流。
2. 只有一次完整的提案可作为 `data-proposal` 返回。允许 `set` 一次修改多个参数并指定对比状态，或单独 `undo`、`redo`、`reset`。严格结构见 `shared/explore/proposal.ts`，再用功能目录校验适用键、枚举、类型、范围和步长。扩展控件时同步更新提案字段和测试替身。模型没有选择实例、访问文件、注入脚本、操作页面或修改会话的工具。
3. `ExploreChat` 仅在最后一轮成功结束后显示唯一的提案。`AgentCard` 再次校验方案及完整快照，用绑定的本地会话预览。只有点击确认才提交，执行器再次检查版本、会话与修订号。空历史、无变化、无效或过期方案不会写入历史。切换实例会销毁卡片，新问题会放弃尚未确认的方案。
4. 参数与对比状态共享单步提交和 20 步历史，预览不消耗历史。恢复原版同时关闭对比。结果卡使用执行回执、同一光点或端点重新计算变化，展示只读实验图及即时说明。撤销和重做同样返回实际结果。追问时只发送用户问题和实验快照，服务端根据前后参数重算变化，执行说明与取消状态留在界面中。执行与撤销本身不会触发第二次模型请求。

验证涵盖 `scripts/explore.test.mjs` 的预览与撤销、`server/tests` 的服务替身和模型工具流，以及 `tests/e2e/explore.spec.ts` 的桌面和手机确认、取消、过期、越界、追问与撤销。

### M6 多步骤 Agent 与智能导览

**路线与模型边界**　`Guide` 随首次打开导览异步加载。功能列表和「问助手」共用一个入口。预设「交互实验」和「AI 工程」，先按目标生成可编辑的本地路线。点击「让助手规划」后，`POST /api/explore/guide` 只接收最长 300 字的目标，沿用 API 的来源检查、模型并发槽和超时。客户端等待上限 20 秒，取消或卸载会中止请求。每次规划只做一次模型决策，规划失败时回退到本地。任务开始后不自动调用模型。

`shared/explore/guide.ts` 维护本站认可的步骤、学习提示、预计时间和演示参数。模型只能从已登记的步骤 ID 中选择并排序。接口与客户端都校验结果，拒绝未知 ID、重复步骤和额外字段。实验步骤必须能从功能目录找到对应控件并通过数值校验。阅读步骤引用技能 ID，文章路径与发布状态仍经 `getSkillDestination` 解析。定位在导航完成后读取当前文章的二级标题。文章标题变动时要同步检查定位提示，缺少目标时显示手动查找提示。

**执行与回执**　`src/lib/explore/guideTask.ts` 管理运行、暂停、完成和超时。每次开始生成独立任务会话，每个功能使用单独的实验副本。最多 5 站、8 次受控导航或演示、15 分钟活跃时间。暂停不计时。同一任务内步骤 ID 唯一，只有当前未完成步骤可以提交。演示前检查修订号和参数，操作确认后执行并依据回执重算角度或控制点，成功后才允许进入下一站。连续实验保留副本状态，跳过只写入跳过标记。导览内的操作不进入自由实验的撤销历史。跨页展示目的地并等待点击，非预期跳转或收起面板时暂停。

**历史与隐私**　完整总结仅在当前会话展示。本地存储 `jay.explore.routes.v1` 最多保存 8 条完成记录的时间及实际完成的步骤 ID。`jay.explore.remaining.v1` 仅保存当前站及后续步骤 ID，未进入下一站的操作不会自动重放。再次载入从新会话开始，实验恢复默认值。读取时验证格式及可用步骤，拒绝无效数据，浏览器禁用存储不影响导览。历史不会发送给模型。

`server/tests/guide.test.ts` 同时验证技能目录与任务状态机。仅测试使用的无输出 TypeScript 配置允许导入站点目录使用的 .ts 扩展名，生产 API 仍按 NodeNext 编译。浏览器用例覆盖跨页、文章与图谱往返、暂停、历史清除和进度恢复。

<a id="m7-首页对话拆解"></a>

### M7 助手对话拆解

最新回复、导航栏「拆开看看」、站点探索卡和导览共用按需加载的 `ChatFlow`。四篇全景教程的观察和分享入口位于全景图下方。进入 `/ask/?lesson=<id>#explore=reply` 时，仅用已登记的课程 ID 选取示例问题和初始观察环节。普通观察入口继续使用默认问题，`#explore=reply-demo` 直接停在公开实录的回放起点。四篇教程共用「查找 RAG 文章」的公开实录，入口标明录制内容，退出回放时可回到对应教程的提问。教程和实录在手机上展开面板，选取问题时收回半屏。预设问题复用助手页草稿冲突处理，仍需读者发送。观察面板的教程链接在新标签页打开对应节点，保留原页面的流和回放位置。关闭观察面板只取消订阅。源码视图使用显式静态导入。

1. `ChatWorkspace` 在提交或重试时新建本轮快照，助手页普通聊天随原请求发送 `trace: true`。拆解问答和文章助手不参与。服务端在同一条 SSE 流中发送临时 `data-chatTrace` 事件。未启用时保持旧协议。
2. `shared/ai/trace.ts` 限定路由、检索、模型、站点附带出处和回退事件。模型事件在费用预留成功后、模型流发出前上报，附带裁剪后的提问数和来源数。工具往返可以触发多次。回退保留先前的模型请求记录。站点附带的推荐卡单独标明，不能用卡片推断模型选择了工具。事件不含提示词、检索原文、鉴权信息或模型输出。
3. `src/lib/ai/client.ts` 在原响应流上透传并计数 Fetch 读取的块和解压后的字节。经 SDK 解析后分离观测事件，按非空 text-delta 累计片段数。读取次数受缓冲影响，不能推断网络包数。`chatTrace.ts` 只在内存中保留最近一轮，最多记录前 16 个服务端事件、8 次工具调用及 128 个文本采样点。长回复保留开头，对后续点降采样，每个点保存累计值。
4. 浏览器单调时钟以提交问题为起点。服务端事件时间包含网络和代理缓冲，检索耗时由服务端单独测量。正文更新按 `PlainReply` 和 `StreamingMarkdown` 提交后 Effect 观察到的各文本部分长度增长计数。按 UTF-16 码元计算进度，不能据此推断屏幕绘制次数或 token 速度。回放按原顺序调整间隔，区分选中时刻已到达和已提交的文字。
5. `ReplyJourney` 临时从当前回复取文字，按采样位置截取纯文本，多个文本部分或失败重试恢复旧回复时仅展示统计。时间线、网址、分享和观测快照不含问答正文。原会话的保存策略独立。`/ask/#explore=reply-demo` 使用 [公开实录](../src/lib/ai/publicReply.ts)，来自指定公开问题在关闭模型的本地 API 上的一次直达。它不写入助手页对话，首个真实请求会替换实录。

`server/tests/llm.test.ts` 使用模型替身验证调用事件和协议隔离。`tests/e2e/chat-flow.spec.ts` 对照响应和 Resource Timing 检查片段、字节、回放、停止、重试和断流。`tests/e2e/reply-journey.spec.ts` 检查公开实录、草稿、站内直达、模型回退和四篇教程的双向定位。

#### 拆开刚才的回复

在 `/ask/`，[ChatWorkspace](../src/component/chat/ChatWorkspace.tsx) 在文章指代、学习意图和 `trace.begin` 之前识别本轮请求的追问。按钮与文字入口都使用最近一次已结束的快照。记录器按更新创建新快照。打开面板后只订阅同一轮的更新，让晚到的引用校验结果也能显示。说明不加入 SDK 消息、会话存储或下一次提问。新请求、重试、本地学习路线、新对话、卸载及 `pagehide` 清空旧说明。重试失败时只描述重试本身。文章助手、实验追问、探索面板问答和恢复的历史消息不借用这份记录。

[服务端事件流](../server/src/stream.ts)在有观测事件的请求中，于 `finish` 前附一条临时 `end`，包含观测事件总数、模型请求发起数和工具事件数。模型计数点在预算中间件的 `wrapStream`，费用预留通过后、实际调用 `doStream` 前。模型返回错误后改用站内资料也保留发起记录。关闭生成和预算不足分别标记，均与主动直达分开。没有公开模型名、结算用量或扣费回执。

[浏览器记录器](../src/lib/ai/chatTrace.ts)独立检查事件白名单、上限、三项计数、结束标记和本轮状态。旧版响应缺少汇总、非法事件、超限或中断时，[本地摘要](../src/lib/ai/replyAudit.ts)和回复拆解面板只给出已观察到的请求下限，未看到发起事件时显示未知。正文降采样不影响事件计数。单独标明的公开实录沿用当时已核实的零次请求。实验推演不写入观测。

[回复旁的说明](../src/component/chat/ReplyAudit.tsx)把检索候选与实际选段分开。目录报告前六项的公开路径、标题匹配级别、名称匹配、独立英文词数及篇数限制。全文检索保留筛选分数与已知淘汰原因。阅读范围从多个候选收窄为一项时，`passages` 只取实际采用的路径、章节和片段 ID。站点随正文附上的来源另有 `evidence` 事件。摘录、工具参数、密钥与内部推理均不进入观测。详见[服务端测试](../server/tests/replyAudit.test.ts)和[浏览器用例](../tests/e2e/reply-audit.spec.ts)。

#### 从本轮回复研究检索

检索事件标明快照、排序单位和已知的选段规则。BM25 与关键词检索保留原始候选的路径、章节和片段 ID。把通过初筛、被分数线或返回数量过滤、通过筛选后只取首项分开。模型事件在发起时记录提示中初始资料的位置，工具结果单独列出。未记录资料明细时不从候选推断。只有站点随回复附加的证据才计入 `evidence`，比较题可定位到 `/inside/?item=bm25`。

[正文渲染](../src/component/chat/StreamingMarkdown.tsx)在最终 Markdown 提交后，按文本部分读取真正生成的引用链接编号。只把编号交给本轮记录器，重渲染时替换并去重。不能用原始文本中的编号、推荐卡数量或模型初始资料数代替。观测本身不能判定语义支持。未观测到最终渲染时不补写零。

[检索实验](../src/component/explore/ChatLabs.tsx)默认展示[公开对照](../src/component/explore/PublicRetrieval.tsx)。当查询、快照或候选范围不一致时，不能把离线排名套到个人问题。只有明确确认后才在内存试算。先取原有保留项并按原总分收紧门槛，按需只按已记录的正文贡献稳定排序，再限制数量。它无法找到原先缺失的片段，也不模拟向量或交叉编码器分数。未完成的回合和缺失的排名不开放试算。

公开记录来自第二轮 P0-2 的冻结问题。已安装对应本地权重并构建匹配版本时，用 `node --import tsx scripts/rag-lab/discovery.mjs /path/to/models --examples` 输出候选顺序、片段定位和短摘录。默认输出仍是完整评测。归档见[公开数据](../src/lib/ai/retrievalExamples.json)。每次 `npm run test:retrieval` 校验预算、问题、目标原句、融合顺序和重排候选集合。快照仍一致时，再核对所有摘录、片段 ID 与真实 BM25 输出。变更快照后保留历史排名，不能将其当成本轮检索。

#### 沿时间线展开 RAG 与工具调用

**检索**　`server/src/retrieval.ts` 默认处理自然语言问题。分词前统一 `Vue3` 和 `Vue 3` 的写法。章节 BM25 的观测结果记录分词数量、最低覆盖词数、候选及保留分数线。标题、摘要、节标题和正文列展示加权取整后的贡献，分数只适合比较同一问题的候选。「检索实验」按上报的分数线试算，追踪和分享均不包含问题或原文。回答时另外从候选中选择证据。

正文检索遇到完整标题、简短主题或关闭 `AI_SECTION_SEARCH` 时沿用 `server/src/knowledge.ts` 的关键词组匹配。每组在各字段至多加分一次，标题 12、摘要 5、节标题 4、正文 2，章节只取合计最高的一节。基础门槛取 2 和首篇分数的八分之一中的较大值。若首篇标题命中，同分类候选达到 2 分也可保留。按得分取前三篇。服务端与试算共用 `shared/ai/ranking.ts`。

实时模型的上下文预检索与文章推荐工具内的查询各自报告。列出文章和沿用上轮来源单独标识，不生成打分。打分记录包含分组数、扫描及候选量和前六名加实际入选项的公开路径、章节序号、加权分、同类资格及已记录的淘汰原因。试算只在已保留的候选上缩小范围或改变顺序，不推断未返回的候选。无命中时保留空结果。

**工具**　`src/lib/ai/toolTrace.ts` 在单次响应内按 SDK 的 toolCallId 配对输入、错误和最终输出，按 start-step 计步，最多跟踪前 8 次调用。观测快照仅保存本轮序号、登记的工具名、阶段和文章数量。结果用现有工具 Schema 校验。原始参数、错误信息及输出不进入观测快照。模型调用和站内数据分别标注。后续模型请求只依据 SDK 回调展示，不从工具结果推断。

**实验**　`ChatLabs` 在时间线内接收本次检索或调用的摘要。「实验」页采用固定样本。工具分支推演共用实时助手的三步上限，第三步关闭工具。推演不执行工具，不回送结果，不接入助手页操作权限。浏览器用例另覆盖重叠调用乱序返回、检索条件收紧与回放隔离。

### M7 文章生成拆解

**编译期**　`vite.config.ts` 把 `scripts/article-trace.ts` 的两个观察插件放在 rehype 链的首尾。前者统计 MDX 输入字节、行数、段落、代码块及待分配 ID 的标题。后者读取 Shiki 样式片段和实际锚点，最多保留五个标题的源码行号、级别和 ID。另记录相对 MDX 路径和最多 64 条原稿位置。Markdown 只收录和公开文本严格一致的单行标题。显式 Heading2、Heading3 只接受真实 JSX 节点上带固定 id 和纯文本的白名单写法，拒绝表达式与任意属性。观察器不改变语法树。MDX 转换后的 Vite 插件记录浏览器侧模块字节数，打包前模块与最终传输大小分开理解。

**静态产物**　仅为 catalog 中已发布的文章生成同目录 `article-trace.json`。构建在写入 head 后通过 parse5 读取最终页面，检查路径与 main，记录整页字节数、元数据、正文标题、二三级锚点和高亮块数。第一个高亮块只截取开头的 HTML 和最多六行、每行最多 80 个片段、合计最多 800 个文本单位的样本。样式仅保留十六进制颜色。缺少编译记录或路径不匹配会让构建失败。静态样本另保留前 64 个合法章节锚点的标题文字和级别，跳过按钮、脚本和隐藏文字。展示章节片段时仅还原标签、锚点和转义后的文字。开发服务始终以当前编译记录为准。若存在对应生产记录且原稿没有更新，附上标明「上次构建」的静态样本。组件单独改动后需重新构建才能更新样本。

**浏览器**　文末「本文如何生成」与功能列表共用 `ExploreEntry` 的 article 意图。文末入口从文章主标题开始，章节内的入口跟随当前阅读位置。按需加载的 `ArticleFlow` 仅请求当前记录，通过 `articleReport` 校验结构和路径。切换文章时取消请求、重置实验。代码预览以 React 文本和颜色片段展示，不执行 HTML、不引入客户端高亮器。源码仅在选中时按需加载。

**观察与接管实验**　已发布文章的 `#explore=article` 直接打开观察，`#explore=highlight` 直接进入代码高亮实验。分享链接仍使用原有版本的结构化片段，增加可选的步骤、固定标题 ID、接管与点亮状态。浏览器现场通过 main 的站内切换标记、静态入口标记和开发环境区分进入方式。面板用 ResizeObserver 读取所选标题尺寸。桌面打开和退出时按当前章节标题的位移补偿滚动。收起或切换视图会清掉正文标记、监听器与临时展开的代码折叠区。

[接管实验](../src/component/explore/ArticleHandoff.tsx)在面板自己的空容器里创建标题和按钮副本，用 hydrateRoot 真实接管，比较接管前后的标题元素引用。实验按钮只改变副本的样式，不执行记录里的 HTML。重置或卸载时先分离容器，再在当前 React 提交完成后卸载独立根。

**目录与阅读状态**　编译期统计只包含插件处理的标题。静态计数包括 React 组件输出的带锚点标题，可能包含隐藏章节。客户端由 `ArticleHeadings` 通过 `articleReading` 发布已有的可见目录和活动 ID。面板与 `TableOfContents` 共用 `visibleHeadings`，不用额外监听滚动或扫描正文。改变实验过滤方式不影响原目录。互动文章隐藏工具栏时仍可从导航进入。

`scripts/article-report.test.mjs` 检查静态样本与构建异常。`tests/e2e/article-flow.spec.ts` 验证按需加载、标题与高亮对照、静态文件字节数、目录跳转、跨页更新和损坏记录恢复。`tests/e2e/article-journey.spec.ts` 覆盖真实标题与行号、接管复用、窄屏操作、源码、分享恢复和阅读位置。

### M7 分享与复现

`src/lib/explore/share.ts` 集中定义分享协议。只对实验数据建模，不序列化 React 状态树。点击 `ShareLink` 时校验并编码为 UTF-8 JSON 和 Base64URL，在当前 origin 下生成带版本的 fragment。仅复用已发布文章路径或技能页中目录认可的 skill，其他场景回到首页。普通查询参数和原有 hash 不复制。片段最长 4096 字符，不发送给 HTTP 服务。链接没有签名或加密，读取时按不可信输入处理。

`Layout` 在浏览器 Effect 中识别分享前缀，按需打开原有探索面板。切换链接时按历史项与完整片段重建面板。解码检查版本、严格字段、取值、跨字段关系和规范编码，拒绝未知功能、重复路线、错误文章路径和越界状态。无效链接回到功能列表，普通文章锚点沿用原有行为。

- 通用实验按功能版本、完整控件集合、步长、范围及光点约束验证。初始化通过 `createExperiment` 的预检逻辑，使用新会话和独立撤销栈。分享原版时保留初始修订，非默认副本从 set 修订开始，可继续使用问助手与受控演示。
- AI 实验只恢复本地模拟与试算。RAG 分享只允许四个公开样例 ID 或内置关键词示例的篇数和分数门槛。链接固定回到 `/ask/`，不继承当前页面和查询参数。拒绝携带个人候选的旧链接及多余字段。工具推演只传登记名称、分支、起始步和进度，流式实验仅传样本片段序号与显示设置。
- 文章链接要求当前路径与文章匹配，目录锚点在已有可见标题中找到后才定位。源码、静态样本和正文不嵌入链接。
- 导览复用 `itinerary` 校验。仅恢复可编辑的步骤及起点。实验站副本可附未完成路线，确认演示后从下一站开始。打开链接不会写入接收者的导览历史、完成回执或剩余路线。不会恢复聊天内容、目标、操作指令、授权或计时器。

新增实验时在协议联合类型里登记必要的公开字段和范围，在实验组件挂载时消费校验后的初始值，使用 `ShareLink` 分享更新后的快照。修改不兼容的控件时递增功能版本，改变编码格式时升级片段版本。协议测试见 `server/tests/share.test.ts`，桌面与手机行为测试见 `tests/e2e/share.spec.ts`。

### M0 性能与验证基线

在 Node 22.22.2、npm 10.9.7 和本地 Chrome 下，`272d915` 的共享入口为 JS 105.1 KiB、CSS 17.8 KiB gzip，桌面及手机共 240 项浏览器检查通过。M1/M2 首次集成后共享入口为 JS 106.2 KiB、CSS 18.0 KiB gzip。面板主模块约 5.6 KiB，面板样式约 2.1 KiB，两项实验的独立 JS 模块各约 1.2 KiB gzip。单模块大小不包含所有依赖，也不代表首屏耗时。保持原有性能预算，浏览器测试另查按需加载。

## 技能图谱

助手页欢迎区与图谱总览共用 `src/content/skills.ts` 每个方向标为 `featured` 的三项技能。助手页用数量标出其余技能。点总览中的代表技能只更新选中状态和详情，点方向展开整个分支。技能 ID 保持稳定，`/skills/?skill=<id>` 可以指定方向或技能。`view=quick|graph|list` 指定速览、图谱或列表，`branch=all` 保留选中代表技能时已展开的分支。静态 HTML 与接管后的默认视图都从「速览」的 Agent / MCP 开始。脚本尚未接管时，完整列表和资源链接可在速览下方用原生折叠区打开。显式视图、展开分支和探索入口可打开图谱。

每项技能展示两个主要入口，可折叠的补充案例和一项相关技能按内容配置。文章、系列和分类从 catalog 解析，文章反查包含直接引用和所属系列。导览仍使用 `getSkillDestination` 读取文章入口。`scripts/skills.test.mjs` 校验精选数量、关联、幕后和项目引用，构建后的内容检查覆盖静态链接。幕后数据和组件无需打进技能页。

`src/lib/skillNavigation.ts` 统一生成分享与返回路径。文章和系列内翻篇通过路由状态传递技能 ID、视图和分支，返回目的地由这些字段重新生成。同一标签页内，技能页按历史记录键暂存最近 32 个入口，浏览器后退时恢复来源链接的焦点，必要时展开「更多案例」并同步列表选中项。

助手页的四条灰色预览曲线在 hydration 后按分组位置对齐。窄屏换成两列时，下排连线沿上排卡片之间的空隙延伸。入口底部的细亮线展开时，四颗光点从接线处同步滑出。光点使用与灰线相同的 SVG 路径，通过移动圆头短划线沿曲线前进。接近卡片时缩小淡出，同色描边接着亮起再缓缓消退。停顿约一秒后进入下一轮。主题色与完整图谱共用。助手页动效遵循减少动态效果设置。

完整图谱的布局和手势逻辑随 `/skills/` 按需加载。`skillLayout` 按画布实测宽度排列节点，窄屏高度随节点边界变化。SVG 连线与原生按钮共享坐标，拖动和缩放按动画帧更新画布变换。桌面可从侧栏切换方向，用 Ctrl 或 ⌘ 配合滚轮缩放。手机默认保留页面滚动，开启触屏手势后工具栏在画布范围内吸顶。两种设备均可使用缩放和适应画布按钮，布局与入场效果遵循减少动态效果设置。

图谱和列表共用 `skill` 查询参数。切换到列表时聚焦当前项，切回图谱后保留选中分支。主动选择技能时只滚动到详情可见的位置，直接打开链接时不抢焦点。

## 在用清单

`/uses/` 的静态 HTML 包含所有分类，浏览器接管后切换为工具列表和详情。窄屏在选中项下方展开详情。工具清单和配置来自 `src/content/uses.generated.json`，图标和个人用法由博客维护。Chrome 条目与 AssetTally 项目共用[预加载实测](./assettally.md)链接。

在 [setup](https://github.com/jayzoou/setup) 中更新清单和配置后，在博客目录运行 `npm run sync:uses`。默认通过 GitHub 公开 API 读取 main 的同一提交。加 `-- --local ../setup` 可离线读取本地仓库的 HEAD，忽略工作区未提交的内容。两种模式均可加 `--ref` 指定完整提交号。先核对生成文件中的提交号、清单差异和配置，再运行 `npm run check:quick`。提交生成文件后，下一次发布才会更新页面。

[sync-uses.mjs](../scripts/sync-uses.mjs) 记录提交日期（北京时间）。[清单解析](../scripts/lib/uses.mjs) 读取 `uses/README.md` 的工具表格和开源项目小节。跨分类同名工具合并，缺少状态的条目不补状态。只提取 `ai/codex/AGENTS.md` 的开头引文，以及 `configs/vscode/` 中主题、图标、首选字体、字号、连字和推荐扩展数量。配置链接固定到来源提交。新增分类或调整表头时同步更新解析规则和 `scripts/uses.test.mjs`。读取或校验失败时保留旧快照。

[关联配置](../src/content/toolRelations.ts) 按工具 ID 引用技能 ID、项目 ID 和文章路径，显示名称从现有目录读取。技能详情与列表、项目卡片、文章末尾共用反向入口。仅展示已发布文章，工具下架后反向入口随清单消失。没有明确关联的工具不填关系。修改清单时检查 ID，尤其注意改名会改变自动生成的 ID。

分享地址使用 `/uses/?tool=codex`。跨分类工具默认打开清单中的第一个分类，从其他分类分享时附加分类 ID，例如 `/uses/?tool=uv&category=oss`。选择工具替换当前历史项，进入其他页面后仍可后退到原工具。复制时只保留当前站点、工具及必要的分类，不传递其他参数和片段。无效工具回到默认清单并给出提示。

## 项目目录

[项目资料](../src/content/projects.ts)中的 `homeProjects` 和 `assistantProjects` 分别决定首页和助手的推荐顺序。[项目分组](../src/content/projectGroups.ts)中的 `featuredProjects` 以面试教练开头，实验链接从文章目录生成。三个代表作品用 `scenario` 介绍使用场景，随后显示原有的实验问题。首页和助手通常用 `summary` 简述作品，用 `projectPath` 链接到 `/projects/#project-<id>`。首页第一个作品是面试教练，第二个是阿橘的 `replyReplay` 公开回放，工作台仍指向阿橘的项目案例。聊天正文仅允许当前和上一版推荐的完整项目锚点。文章的核心话题关联 `projectCases` 中的案例时，文末显示对应实践入口，排除在知识导出之外。[项目分组](../src/content/projectGroups.ts)把精选和常规分组合并成 `projects`，供话题和工具查找。每件作品只在项目页出现一次，换组时保留 ID 和旧链接。站内体验由 React Router 跳转，外部链接在新标签页打开。本站的前后端入口分别指向同仓的 `src/` 和 `server/`。

[项目页](../src/component/Projects.tsx)把[案例](../src/component/ProjectCases.tsx)写到原生 `details` 中，默认收起。脚本接管后根据项目锚点展开对应案例，切换时替换当前历史条目，保留浏览器返回路径。旧的 `#project-agent-skills` 和 `#project-ai-learning-workbench` 也会展开所在案例。原生锚点跳转可能先于折叠发生，目标变化时在下一帧检查位置，必要时把目标移回视口。无脚本时能直接展开阅读主记录。案例切换不请求模型、不触发实测。对照项按本次访问的历史键和项目 ID 保存在内存中，最多 32 项。原文返回链接带回访问键，刷新或新开链接仍使用默认项。

- 面试教练和原文的 SDK 实验共用[会话提交逻辑](../shared/ai/sessionCommit.ts)。项目页只模拟回执丢失和提交前停止，刷新按钮读模拟结果，不请求模型、写入会话或刷新网页。切换到同一作品的另一篇原文时继续保留项目来源。
- 阿橘的「找文章」和助手回放共用[公开实录](../src/lib/ai/publicReply.ts)。实录来自关闭生成服务时的本地请求，保留录制时的索引规模和问题，原文链接按实录命中的路径查当前目录。「问原因」是流程示例，链接到 RAG 教程的观察入口。
- 「工程实践」里的 AI 协作展示本站话题空间的一次开发验收。WebKit 模拟 320 × 568 视口，选中「模型训练」前开始逐帧采集 `document.documentElement.scrollWidth`，对照动画期间峰值与结束值。移动端光环初始倍率和角度从 1.6、22° 调整为 1.18、14°。峰值 322 → 320 px，两次结束值均为 320 px。这是当次实测，复查时要启用动画并使用相同视口。
- SidePages 取自[本站迁移记录](./sidepages-migration.md)，35 页指 1.0.1 升到 1.1.0 时的规模。展示本机交替构建 5 对的中位数，保留耗时区间重叠的限制。

「工程实践」中的 WebProbe 截图来自使用示例数据运行的本地 4.0 版，点按后由 `MediaPreview` 放大。发布流程链接指向公开的 3.0 文档。「工程实践」中的 AssetTally 展示[本站 0.2.0 预加载实测](./assettally.md)中模拟手机上的 React 接管时间变化。「AI 应用」中的句间用原生 `details` 收起固定批注示例，按项目锚点访问时直接展开，接受与撤销只更新组件状态，不请求 API。

构建时输出完整静态 HTML。分类导航、相关 npm 包和早期项目折叠使用原生 HTML。分类栏在窄屏大字号下改用两字简称，保留完整的无障碍名称。吸顶后，`ResizeObserver` 将栏高同步给锚点偏移。滚动时按帧更新 `aria-current`，不改写地址或浏览历史。短分组在页尾可能共享同一滚动位置，此时优先标记标题仍可见的目标分组。

## 代码块只有一条渲染路径

MDX 在构建/开发编译时运行 `@shikijs/rehype`，用 Vesper 主题输出带 token 颜色的 HTML/React 节点。高亮块与未标语言的正文代码块共用 `--color-code-bg` 底色，由 `code.css` 设置字号与间距。未知语言回退纯文本，行内代码保持原样。Shiki 与插件精确使用 3.21.0，均为开发依赖；浏览器不加载高亮器、语言包、主题包或高亮 WASM。

MDX 编译通过 `providerImportSource` 使用 `MDXProvider`。其 `pre` 映射是 `CodeBlock`。Shiki 的 `addLanguageClass` 在编译期保留语言名，代码工具栏读出语言或由对照教程通过 `codeLabel` 指定框架名。复制按钮独立于滚动区域，宽代码和表格共用 `useScrollEdges`，仅在内容溢出时开放键盘滚动。复制保留代码缩进，仅去掉 fenced code 自带的最后一个换行。Markdown 表格和正文显式写出的 JSX 表格共用 `ArticleTable`，宽表可键盘横向滚动，边缘提示跟随实际位置。

`rehype-headings.ts` 在编译时生成稳定的标题 ID，保留显式 ID 并避开冲突。已发布文章的阅读工具紧跟一级标题。没有一级标题的旧文章使用目录中的文章标题。《动词时态》删除可见的旧元数据标题后，保留其锚点别名，并在目录中记录原首个正文标题的序号偏移。

## 文章目录与阅读位置

[ArticleHeadings](../src/component/ArticleHeadings.tsx) 在挂载时收集二、三级标题，按文档顺序关联父章节。文章目录与项目分类共用 [observePagePosition](../src/lib/observePagePosition.ts)，按帧合并滚动读数，按文档顺序二分查找当前标题。`ResizeObserver` 监听正文和工具栏尺寸。锚点偏移随吸顶工具栏高度变化，正文页尾以最后一个标题为准。多个项目锚点共用页尾位置时，项目分类优先高亮当前网址中可见目标所属的分组。阅读进度条直接更新缩放比例，超过一屏半时显示返回顶部按钮。手机将按钮放在阅读工具栏中，避免遮挡正文。

[TableOfContents](../src/component/TableOfContents.tsx) 和正文共用一行网格。正文独立居中，左侧留白容纳目录，目录挂载和展开不改变行宽。少于两个可见标题时省略目录。默认刻度按主章节排列，小节沿用所属主章节的刻度。展开后列出全部可见标题，在目录内滚动到当前小节。紧凑目录根据触发位置选择向上或向下展开，只限制面板高度。全景教程保留自己的宽布局。阅读进度止于正文末尾，单节短文不显示进度线。编译期识别仅有一个章节标题且使用 Reading 的短课，把实验开关放入工具栏。流式实验收起时销毁发送线程，保留同一输出长度下已完成的本机数据。

[本机书签](../src/lib/useArticleBookmark.ts)通过完整目录显式保存，每篇一条，存储键由文章路径生成。值仅包含公开标题、锚点及可选的带版本段落标识。文章修改后，失效的段落标识回退到仍能核对的章节。站内隐私模式不读写。恢复由读者主动触发，外部深链和历史位置照常生效。

相邻章节和目录链接共用跳转逻辑，保留地址栏中的阅读参数与路由来源，焦点交给目标标题。「回到原段」记住本篇第一次目录跳转前的历史条目，交给路由的 ScrollRestoration 恢复位置。再次点击同一锚点没有新增历史条目时，直接恢复滚动位置。标题工具用图标和 CSS 显示操作文案，避免污染标题文本和知识导出。学习路线的进度卡延后挂载时，仅在标题偏移落入卡片高度范围内校正目标位置。

构建后可运行 `npm run test:e2e -- article-reading.spec.ts study.spec.ts`，检查跨节跳转、目录跟随、页尾、代码滚动与复制、学习位置恢复。

文章中的 Mermaid 按需加载，AI 导读的脑图在展开后渲染，两者共用 `useMermaid`。

## 样式职责

`src/styles/index.css` 是唯一全局样式入口；UnoCSS 保留用于 MDX 中的局部工具类。

| 文件 | 职责 |
| --- | --- |
| `tokens.css` | 颜色、字体、间距、圆角、页面宽度、按压动效参数 |
| `base.css` | 基础元素、通用按钮、焦点、无障碍辅助类、减少动画偏好 |
| `layout.css` | 页头、分类导航、内容容器和列表 |
| `src/component/ArticleLayout.css` | 随文章加载的目录、进度条、阅读工具和导读面板 |
| `prose.css` | 正文、表格、公式和内容组件 |
| `code.css` | 代码块排版、滚动、复制按钮及触屏状态 |

博客背景使用共享变量 `--color-bg`（`#1D1E1E`）。文章页在 `.content-with-toc` 内使用柔灰配色，正文为 `#DBDCD9`。主标题为 28–36px，普通正文在桌面和手机分别为 17px 和 16px，行高分别为 1.9 和 1.875 倍。桌面正文最宽 629px，全景图保留独立宽度。尺寸按默认根字号换算。

[rehypeReading](../scripts/rehype-reading.ts) 在文章编译记录采集后处理中文标题和长段落的换行。段落只有一个 `strong` 子节点且无其他文字时标记 `data-reading-point`。博客正文按此调整字号和相邻段距，`strong` 内的 `em` 用暖色突出对照词。交互作品不启用这套强调样式。分词在构建时完成，知识导出按原文拼接排版标签内的文字。手机章节操作收进标题右侧的按钮，桌面保留直接操作。普通提示词按可用宽度折行，依赖空格对齐的目录和代码保持原格式。

页头的「跳到正文」在键盘聚焦时显示，接管后保留当前地址与历史记录。桌面和手机的主导航依次为「文章」「项目」「技能」「在用」「更多」。「更多」中提供「本站幕后」与 GitHub。手机放大文字时，导航先收窄标签内边距，保留至少 44px 的触控宽度和高度，空间不足时换行。文章、项目、技能、在用共用 `directory-page` 和 `directory-heading` 控制版心、标题与留白。窄屏下分类导航自动分行，不依赖浏览器脚本定位当前分类。

通用操作使用 [Button](../src/component/ui/Button.tsx)，原生目录 summary 共用同一套按钮样式。主导航、阅读工具和筛选框使用 44px 最小高度。分类页和全部文章共用 [SearchField](../src/component/ui/SearchField.tsx)，清除后回到输入框，页面组件维护 URL 和筛选逻辑。窄屏与静态页面接管的回归见 [layout.spec.ts](../tests/e2e/layout.spec.ts)。

助手页对话的 `chat.css`、文章学习进度的 `StudyProgress.css` 和各教程样式由所属模块导入。技能预览、完整图谱与助手页学习路线卡片使用各自的 CSS Module 并复用站点 tokens。路线卡片的山景插图只随助手页模块加载。

响应式断点只在相应职责文件中维护。文章在 1024px 及以下使用吸顶工具栏中的折叠目录，更宽时默认展示章节刻度。放大文字导致文章容器小于 60rem 时也使用折叠目录。640px 及以下使用手机排版。按压反馈由 tokens 的 `--press-scale*`/`--motion-press`/`--motion-release` 驱动。按钮与卡片缩放按压并叠加状态色。文字导航链接缩放并变品牌色、无背景，导航加载中以降透明表示 pending。整宽文章行与下拉菜单项仅状态色。减少动画偏好下缩放变量归一，只保留色彩反馈。不要重新引入重复的 App/index CSS、全局工具类覆盖或第二套代码块样式。

## 性能约束与验证

阿橘的[首次使用观察](./aju-reader-study.md)独立于站点。`npm run study:aju` 通过[单独的构建入口](../scripts/build-reader-study.mjs)把题本、React 表单和样式打包到 `build/reader-study.html`，不加载站点插件，不导入博客运行时，不使用 API 或浏览器持久化。文件由主持人本机打开。只有主动导出时才生成匿名 JSON。[观察协议](../scripts/reader-study/study.ts)约束可记录字段、分配顺序、提示和退出，按题本版本、构建、模型组合、生成状态与轮次隔离。统计和题卡由 `tsconfig.node.json` 检查，Playwright 用同一构建脚本的标准输出测试离线文件。

[Vite 配置](../vite.config.ts)只在客户端生产构建中启用 AssetTally 0.2.3，跳过 SidePages 的嵌套 SSR 构建。`report: 'detailed'` 保留默认优化。插件保持客户端模块图和 React 接管的正文不变，在 SidePages 生成 HTML 后按页判断能否提前加载水合模块、内联独占的小样式。共享样式保留外链，便于跨页复用。可在 `.assettally/build.json` 的 `staticPages.pages[].decisions` 查看每项操作及跳过原因。

随后 [enrich-html.mjs](../scripts/enrich-html.mjs) 补充直接依赖的预加载链接并记录文章最终 HTML 大小。`npm run verify:assets` 在最终 `dist/` 的临时副本上测量。AssetTally 的静态服务器不运行后端，[验证脚本](../scripts/verify-assets.mjs) 仅在副本中为 `/api/activity` 提供空列表、为 `/api/desk-weather` 提供 `null`，保持离线测量可复现。该测量不包含线上活动流，不能替代 API 联调。比较插件收益时，保持站点的预加载脚本和依赖拆分不变。浏览器报告留在本地。见[历史实测与复测命令](./assettally.md)。

`check:performance` 按 Vite manifest 对每个水合入口递归跟随静态 imports，取所有入口依赖的交集，JS 再加最大的单个接管入口。脚本核对入口数量和共享入口，按 `.vite/pages.json` 单独检查每个 MDX chunk。预算为共享 JS 150 KiB gzip、共享 CSS 20 KiB gzip、单个 MDX 页面 chunk 250 KiB gzip。预算不能通过调整警告阈值替代优化；如确需修改，需说明实际用户影响。

知识快照预算按分片计：单片上限 60 KiB gzip（2026-12-11 拆分导出时设立；此前单体上限 175 KiB，历史实测 139.5 → 164 → 171.2 KiB）。拆分后服务端启动只解析约 1 KiB 的 manifest，分片按需懒加载，60 KiB 上限约束单次解析与内存块；分类超出上限由导出器继续分片，不得上调上限。浏览器不下载任何分片。原共享 JS/CSS 与单页预算不变。

Mermaid 的大依赖只在相关文章或用户打开 AI 脑图后使用。

`npm run check:quick` 和 `npm run check` 共用 `check:base`，先完成环境、lint、类型、校验器和 API 测试、构建、内容与静态元数据校验、检索和性能预算检查。日常快速检查只运行核心浏览器用例，交付前和 CI 运行全部用例。两者都覆盖桌面和手机。部分交互教程测试通过减少动态效果来缩短步骤间的等待，验证动画时显式恢复正常动效。

浏览器测试验证静态高亮、单页模块加载、不加载无关重依赖、复制、目录、AI 交互及桌面/手机排版。默认接口替身与真实后端联调分别运行，模型替身只验证集成行为。

## API、共享契约和内容快照

静态生成与 Hono API 共享根 npm 项目。静态站点输出到 `dist/`，API 用独立的 NodeNext 配置编译到 `build/api/`。API 包包含从根锁文件离线派生的运行依赖、启动入口、默认公开简介和知识快照。两个产物按同一提交发布。Vite 开发和预览将 `/api` 转给 Node，浏览器使用相对 URL，分域部署也可通过 `VITE_API_BASE_URL` 配置。生产与测试按精确来源白名单校验，开发模式另允许回环来源。浏览器构建只导入共享契约，模型配置和密钥由 Node 读取。

知识导出按分类分片：`export-knowledge.mjs` 从 catalog 选择 published 文章、从静态 HTML 的 main 提取正文和 h1–h3 锚点（排除 AI 导读、导航、复制控件与图表源码），分类内按 gzip 50 KiB 贪心打包成 `build/api/server/data/knowledge/<分类-slug>[-N].json` 分片，逐片原子替换；manifest `knowledge.json`（version + 分片文件/篇数/路径）最后提交，是读取端的提交点（commit point），提交后清理未列出的旧分片。内容哈希生成 version，分片与 manifest 分别通过 Zod 校验。服务端启动只解析 manifest（`KnowledgeStore`），正文分片按需懒加载并缓存：`/health` 与计数不触发分片读取，搜索/导读加载全量快照，单篇点拨只加载所在分片。生产启动要求 manifest 存在。开发正文变化后运行 `npm run build:knowledge`，然后重启 API。

行内揭晓与折叠解析共用 `ContentReveal`，动画遵循系统的减少动态效果设置。

选演出、树遍历和二分查找使用本地数据。交互组件位于 `src/component/posts/algorithm/`，演示区不进入知识快照，推导、代码和示例结果保留在静态正文。

`shared/ai/contracts.ts` 是 v1 的 DTO、Zod Schema、消息类型和版本的来源。SSE 使用 AI SDK UI Message Stream，客户端把校验后的 parts 映射到固定工具组件；ToolCard 用按工具名注册的渲染表，新增工具只需添加渲染器与契约 Schema。助手页在当前标签页保存草稿、待完成问题和最近的完整对话轮次，流式期间存储写入经 400ms 防抖并在页面隐藏/卸载时落盘；会话恢复与持久化、滚动跟随、撤销计时分别由 `useChatSession`、`useChatFollow`、`useChatUndo` 承担。未收到结束事件的流标记为中断，重试成功后才替换原回复。文章问答传输有界的用户问题及所选章节、近期列表的路径、锚点和可选版本，由 API 从已发布快照解析。停止和页面离开会取消请求，服务端将取消传给模型上游并清理并发槽位。

<a id="首页文章检索与追问"></a>

### 助手文章检索与追问

[网页目录](../src/lib/articleList.ts)与 [文章 API](../server/src/articleSearch.ts) 共用 [目录匹配和排序](../shared/ai/catalogSearch.ts)。构建从 `catalogSearchData` 导出分类、检索词、系列、话题、方法、简介、作品步骤及入口。字段变化会更新知识版本。只在目录匹配时使用这些字段，摘录和问答证据仍取自原文章节。

`GET /api/articles` 接受最长 200 字符的 `q`。空查询按发布序号取最新 5 篇文章。有查询时先查目录，优先文章，再列交互作品，合计最多 3 条。项目直达链接由网页另外展示。命中指定步骤时跳到相应原文位置，其他关键词可在已命中的页面内定位章节。目录没有结果时再查正文。`AI_SECTION_SEARCH=false` 仍保留目录匹配，正文改用关键词检索。`npm run test:retrieval` 逐项比较网页和两种后端配置，并核对摘录所在章节。

[publicArticles](../server/src/articleSearch.ts) 为能通过 `resolveSources` 复核的摘录附加 `version` 和 `chunkId`。网页可保留只有目录信息的结果。外部工具只返回能定位到公开原句的结果。

#### 本地只读 MCP

[适配器](../scripts/aju-mcp.mjs)运行在本机仓库，使用开发依赖里的 MCP SDK。构建后从固定目录读取公开知识分片，按构建规则核对内容版本。一次进程只服务一版快照。调用前检查清单，缺失返回 `SNAPSHOT_UNAVAILABLE`，已更新返回 `RESTART_REQUIRED`。两端默认开启章节检索，若 API 关闭此功能，启动适配器时也要显式传入 `AI_SECTION_SEARCH=false`。进程不读取服务端配置文件，不打开端口，API 部署包不引入 MCP SDK。

| 工具 | 允许的参数 | 公开结果 |
| --- | --- | --- |
| `search_articles` | `query` 去空白后 1～200 字符 | 至多三条标题、章节、原句、链接与 `reference` |
| `read_article_section` | `path`、`anchor`、`version`、`chunkId` | 同一片段及所在章节的索引正文，最多 30000 字符 |
| `list_experiments` | 同一组四个字段 | 仅该来源对应的[已登记实验](../shared/ai/activities.ts)。无匹配返回空列表 |

标识只参与快照匹配，不拼成本地文件路径。参数缺失、额外字段与越界值由 SDK 拒绝。版本不同返回 `STALE_VERSION`。未公开、锚点失效或片段混用统一返回 `REFERENCE_NOT_FOUND`。SDK 取消后客户端收到 `AbortError`，服务端在读清单前后检查信号，不再返回业务结果。检索是本地同步计算，已开始的同步片段不会被抢占。没有对外的任意读写、会话和学习记录工具。

[终端客户端](../scripts/lib/aju-client.mjs)经 stdio 调用，检查原句出现在返回正文中，退出时关闭子进程。`npm run test:retrieval` 运行[协议对照](../scripts/lib/evaluate-mcp.mjs)。[浏览器测试](../tests/e2e/aju-mcp.spec.ts)比对真实 HTTP 返回和本地客户端，按实验链接操作，再用独立的站内聊天服务提问。

#### 文章推荐与追问

明确请阿橘列文章时也优先查目录。如果章节检索和目录首篇一致，助手可以用正文相关的其他页面补足推荐。知识快照保留文章的可选 `aliases`。明确找文章且检索词完整命中别名时，助手直接返回该文，普通提问仍走章节检索。「有哪些关于闭包的文章」「闭包有哪些相关文章」「RAG 文章有哪些」等明确整句请求走站内直达。主题在前时，接受 2～16 个汉字，或 2～40 个以字母开头的英文字母和数字。追加「顺便讲原理」时，默认取目录首篇的对应章节，让模型解释并附上同一个入口。用[本地接口测试](../server/tests/budget.test.ts)核对返回的章节和生成请求次数，用[检索题集](../scripts/retrieval-cases.mjs)检查构建后的知识库能区分概念解释与本站实现。

目录、文章 API 和对话共用[现象与问法](../shared/ai/discovery.ts)。明确的项目体验走已登记的面试教练入口。点赞现象由两个计数的变化区分，共享计数对应闭包，等待期间换了对象对应相册。线索不足时，目录给出两个选项，对话先澄清，把两个候选的版本和片段引用留给下一轮。短答须在当前快照重新解析这对候选。工具超时仍使用已有的取消探针。提示只在场景命中且出处有效时显示，提示本身不充当原文。客户端的学习路线仍在发送前处理。

[口语问法](../shared/ai/discovery.ts)只在整句问定义时归一为 RAG，原问题保留在对话里。目录与文章 API 共用 `directoryTerm`。查询和文档使用不同模型的问法定位到 `rag-encode`，比较本站与教程转到已有的双证据流程。明确要求实验、实现或解释的断线问题分别打开登记项目、定位到 `sdk-load` 或给出提交前后的区别。原文缺失时停止引用。要求纯文字时隐藏操作入口。

断线问题的回复元数据 `recovery` 携带快照版本与当前目标。只有目标未定时直接展示三个选项。客户端核对阅读索引后才允许改选，另起一轮只提交原问题和 `redirectGoal`，草稿仍留在本地。服务端只接受一个用户问题、当前版本和枚举目标，重新识别原问题，拒绝外加路径、引用或其他改选指令。代码与解释使用经核验的摘录，模拟入口由项目登记信息构造。部署换版时旧选择失效。

[混合检索对照](./aju-discovery-evaluation.md)只在本地执行。先 `npm run build`，再用 `node --import tsx scripts/rag-lab/discovery.mjs /path/to/models`，模型目录须已有两个 Xenova 模型。脚本核对冻结版本，使用构建快照和现有分段规则，在内存中比较同一候选预算下的检索结果。默认检查不下载权重。站点、API 与常规构建都不加载这些模型。

[RAG 节点导出](../scripts/lib/rag-sections.mjs)沿用教程定义，从节点 ID 得到稳定的 `#rag-<id>`。每节的 `target` 保存节点、路径视图、初始代码步骤和示例源码版本，参与快照哈希。静态 HTML、公开索引、知识分片和实际视图解码分别核验。两种检索都对概念总览排除节点细节。问具体步骤时保留节点，查 Jay 的工程取舍仍由案例路由处理。[检索验收](../scripts/lib/evaluate-discovery.mjs)用本机替身核对生成请求和证据，[浏览器用例](../tests/e2e/discovery.spec.ts)从对话打开每个节点并返回。

1. `scripts/export-knowledge.mjs` 保留段落与代码块的换行边界。导出和审计都会拒绝无可引用正文、章节文本为空、锚点缺失或重复的页面，错误里带有路径。实验控件仍从知识导出排除，正文保留读者可以独立核对的条件与结论。构建按 `shared/ai/activities.ts` 核对交互组件标记、目标与关联锚点，仅登记 JavaScript 闭包章节的点赞和循环变量实验。部署到静态站的 `reading-index.json` 只列版本和已发布文章的可用锚点。文章页和有来源卡片的对话按需读取该文件，未通过核对时不提供相应操作。
2. 每份知识快照第一次执行章节查询时建立内存倒排索引。[切分规则](../server/src/passages.ts)由检索和引用还原共用，每段最多 440 个 UTF-16 码元，超长块相邻片段重叠 80 个码元。策略与正文一起计算知识版本。更改分段规则时同步更新策略的 `revision`。中文用 `Intl.Segmenter` 配合技术词表和语法术语，英文保留标识符和成员访问。问题里只有一个明确的英文标识符时，正文中该词的匹配权重提高四分之一。按词的稀有度、正文词频及长度打分，结合标题、摘要、小节、实验词和覆盖率，降低只复述问题的片段排名。每篇取最佳片段，保留最高分 52% 以上的前三篇。无明确对象且前两名接近时先询问读者。
3. `server/src/chatReference.ts` 解析本轮指定的对象、手选章节、上一轮来源与有序列表。对话来源使用 `path`、`anchor`、`version` 和 `chunkId`。片段 ID 从路径、章节和实际摘录生成，客户端不上传助手回答或卡片摘录。服务端只从该版本和章节重建片段，拒绝错配或缺少版本的片段 ID。改述、换例沿用原片段。旧记录只有章节、改述时又无法唯一还原原文的，提示重选。读者从文章主动选定整节时仍可在文内检索。序号按原列表解释，疑义或过期引用可直接澄清。追问可在同篇重搜，明确切换文章时从当前问题重新组织历史。手选引用随提问消费一次，移除引用时在下一条消息标记上下文起点。开始新对话后不再带入旧消息。文章返回使用路由状态，带回章节不会自动发送。不保存模式离开页面后不会恢复旧会话。
4. 命中阅读分支后调用一次模型，只提供问题、必要的用户历史和一至两段带编号的证据，不提供工具、站点实现目录或个人简历。来源由服务端在 SSE 开始时发出。暂停生成、预算耗尽或首段失败时仍可查看来源。纯文字模式保留引用元数据，隐藏卡片。明确的推荐列表、站点探索和工具教学仍走各自流程。
5. 引用标记在回复结束后才可点击。浏览器核对同一回复的来源顺序、路径、章节、版本、片段 ID 和本地发布目录，并检查相邻文本与摘录有无共用词。缺少章节、索引不可用或版本不符时，卡片只给本地目录确认已发布的文章首页链接，不显示未核实的摘录或章节操作。未知页面没有链接。词面重合只用于过滤明显无关的标记，无法证明结论正确。模型写出的文章链接不会直接生效。人工复核需检查原文和限定条件。
6. `npm run build` 后运行 `npm run test:retrieval -- --details`。脚本用同一快照比较两种检索并核对实际选段、改写问题、无关问题和多轮场景。[追问评测](../scripts/lib/evaluate-followups.mjs)经本地聊天接口发送首问和三组独立追问，用模型替身核对请求中的首问、支持句、来源和调用次数。无需密钥，不评判生成答案的质量。正文调整导致支持句变化时，先核对语义再更新 `scripts/retrieval-cases.mjs`。设 `AI_SECTION_SEARCH=false` 并重启 API 可切回旧检索与指代方式，保留客户端来源校验和预算检查。

### 文章内的选区与追问

[编译插件](../scripts/rehype-reading.ts)在 Shiki 之后给 MDX 段落和代码块写入 `data-aju`，标识包含块类型、顺序和源文件版本摘要。导出时[按静态 DOM 取原文](../scripts/lib/knowledge.mjs)，保留空格、换行、章节和引用组，排除交互控件。块表进入版本化服务端分片，公开阅读索引仍只含版本与章节。修改内容后同步构建并发布站点与 API。

- [文章入口](../src/component/ai/ReaderAsk.tsx)响应选区、章节、代码和原文对照事件。采样率对照用相邻正文的标识和可编辑问题打开问答，切换条件不触发网络请求。[定位逻辑](../src/lib/ai/articleSelection.ts)用 DOM Range 计算 UTF-16 左闭右开偏移，代码按从 1 开始的闭区间行号定位。跨段、空白、重复标识和过长选区不直接发送。选区上限为 800 个 UTF-16 单元，代码同时限制 20 行。
- 问答入口把面板挂到正文之外，容器宽度达到 78rem 时使用右侧留白，否则从底部打开。面板跟随可视视口的高度，触摸打开时保留输入选择权。手机工具栏吸顶后，收起问答会把追问入口留在工具栏。打开目录会保留草稿和对话。
- [面板](../src/component/ai/ReaderPanel.tsx)按需加载。首问没有草稿时，按选中的段落、代码、实验或整节给一个填入示例。选段下拉框保留当前选项和键盘焦点，允许连续换段。通过 `/api/chat` 提交问题和 `selection`，包含文章路径、版本、锚点、类型及范围或登记的实验 ID，不发送正文。改选、新对话、关闭和换页会卸载当前对话并停止生成，收起则保留内存中的问答。为防误操作，改选最多在本页保留一份可撤销的记录，关闭后 6 秒或换页立即释放。独立对话只接收章节引用。
- [服务端](../server/src/inlineReading.ts)核对版本和边界，定位失败时在分配生成额度前返回 400 或 409。第一条证据固定为选区。代码可补同一块中的邻行。段落可带相邻解释，按问题、附近文本与较早章节引文的词面重合补查最多两组引文。同一条款中的多段可由服务端合并，`through` 记录末段，浏览器核对整条引文后才允许跳转。最多 5 条证据，摘录共不超过 3,000 个 UTF-16 单元，保留最近 4 个用户问题，并沿用聊天输入预算。该方法不保证找齐任意跨章节前提。
- 文章里的实验仅关联已登记的出处。四篇全景教程继续使用 `LessonTutor` 的源码与实验参数校验、历史裁剪。普通文章面板不读取实验里填写的内容。
- [检索评测](../scripts/lib/evaluate-followups.mjs)核对最终模型请求与构建后的原文位置。[API 用例](../server/tests/inlineReading.test.ts)测试伪造位置、越界、版本和预算。[浏览器用例](../tests/e2e/reader-ask.spec.ts)验证桌面、手机与键盘操作，[RAG 教程用例](../tests/e2e/rag.spec.ts)复查引用映射第 51 行。

### 从回答进入本地实验

- [活动登记](../shared/ai/activities.ts)把实验 ID 和修订号绑定到固定视图、候选参数、观察项与教程锚点。[知识导出](../scripts/export-knowledge.mjs)补入 RAG 的编号校验节点，复用 Agent 的取消节点。登记目标必须出现在已发布文章的章节与静态 HTML 中。
- [匹配逻辑](../server/src/verification.ts)只检查当前问题和核对过的摘录。简短的「漏查了什么」需要原句佐证。匹配独立问题时使用对应教程的原文。明确要求打开某个实验时，服务端直接返回，跳过生成。讲解、暂停生成与降级都沿用原有的来源通道，不增加模型调用。模型输出的链接和实验名称不会启动实验。
- 消息元数据 `verification` 只含 `id`、`revision`、`version`。[客户端](../src/component/ai/Verification.tsx)核对登记、发布状态、知识快照版本及锚点。旧卡片提供可用的教程链接，缺失的锚点降级到文章页。只在本轮收到直达响应时自动打开，刷新恢复对话不重放操作。
- [实验对话框](../src/component/ai/VerificationDialog.tsx)按需加载。手动改参数后用 `compare(pair)` 在本地列出上一步的变化，打开对照后再由读者确认是否追问。实验复用 [RAG 核对界面](../shared/experiments/RagExperiment.tsx)和 [Agent 探针](../shared/ai/agentLab.ts)。图书馆修订 2 允许修改编号起点、K（1 或 2）和周日资料是否保留。Agent 固定超时 300 ms，只开放 100 ms 用户取消。副本随对话框卸载丢弃，原文位置由陪读面板保留，同一地址的浏览器历史项只用于返回。实验值不进入 URL、普通对话或教程进度。
- [服务端测试](../server/tests/verification.test.ts)核对来源、拒绝额外参数、检查调用次数与模拟结果。[陪读测试](../tests/e2e/reader-ask.spec.ts)和[独立实验测试](../tests/e2e/verify-activity.spec.ts)覆盖返回选区、恢复会话、关闭问答、版本失效与桌面和手机的实际操作。

### 带着实验结果继续问

- [实验对照](../src/component/ai/ExperimentReview.tsx)在图书馆和 Agent 实验中接收触发这条回答的用户问题和已核对的知识版本。对话框从登记项读取初始参数，额外保留上次和当前两组值。切换基准、对比、查看本地解释、预测与运行均不发请求。从这两篇教程直接进入时只开放本地流程。
- 点击「确认发送」后单独调用 `POST /api/experiments/ask`。[严格契约](../shared/ai/experimentReview.ts)为 RAG 与 Agent 复用原有参数校验，这两种实验只收原问题、追问、知识版本、实验修订号和 `comparison` 中的实验 ID 与两组参数。未登记字段和浏览器提供的结果返回 400。版本或文章锚点不匹配返回 409。服务端使用登记的固定条件运行两次 `replay` 或 `probe`。程序给出差异和结论，多项变化时只允许恢复其中一项。
- 点赞实验修订 1。聊天只在锁定一个经核对的目标时提供示例。「另一只也变了」需先澄清。原文[计数器](../src/component/posts/js-core/Closure.tsx)与[相册](../src/component/posts/js-core/Likes.tsx)则打开当前操作的副本。原文直达使用 `#like-counters` 和 `#like-album`，构建同时检查章节和实验锚点。
- [操作逻辑](../shared/ai/likeLab.ts)由原文和重放共用。计数器沿用 [createCounter](../shared/ai/counter.ts)，从 0、0 开始。相册从阿橘 1、芝麻 8 开始，初始看阿橘。原文的 Promise 在模拟回复后执行回调，[重放](../shared/ai/likeReview.ts)则在 `reply` 处同步执行同一回调。每轮重新创建闭包和照片，不修改外面的原件。
- 两个点赞实验都只提交本次追问、知识版本、修订号及 `comparison` 中的 ID、前后写法和一份有序事件。计数器的 A、B 表示点击对象。相册的 A、B 表示翻到哪一张，必须包含一次 `like` 和随后一次 `reply`。每次最多 16 步，超出须重开，不截断推断。初值、第二份序列、历史问题和赞数都不接受。首次观察显示操作前后，切换写法后显示同一序列的两次结果。见[点赞用例](../tests/e2e/like-review.spec.ts)。
- [接口](../server/src/app.ts)沿用聊天额度与幂等键。[模型](../server/src/llm.ts)只收到该类实验允许的问题、参数和重算结果，不走全站检索，不提供工具。只接受一项允许的改动及纯文本提示。生成关闭、失败或输出越界时返回程序建议。网络请求失败时可继续用本地讲解。
- 界面再次核对版本、结论和允许的改动，读者选择预测并确认才执行。每次修改或复位递增步骤号，即使改回原值也不会恢复旧建议。重复确认只消费当前步骤一次。停止、切换基准或卸载时中止请求，忽略迟到结果。实验追问不进入聊天历史、分享或学习记录。见[浏览器测试](../tests/e2e/experiment-review.spec.ts)。

- [分步验证](../src/component/ai/LibraryAgent.tsx)只在图书馆的答案缺乏支持时提供。启动时拷贝当前参数，优先采用已校验的本次模型建议，否则按[本地规则](../shared/ai/libraryAgent.ts)查看编号是否存在、周日原文是否在场。每次确认仅能恢复资料或从 1 编号。一切观察都由 `replay` 生成。任务 ID、步骤、修订号、实验版本、初始参数及待确认操作不符就停止。只保存弹窗内回执，原实验改动或退出时卸载。
- 验证只运行同步白名单操作。新请求和费用预算均为零，之前的追问独立走原有额度。两次变更或 120 秒即停止，确认时再检查期限，防止后台标签页延迟触发定时器。取消、拒绝、已支持或没有新信息都不再提议。与跨文章补查开关无关。

### 多处依据与受限补查

- [章节检索](../server/src/retrieval.ts)默认按文章路径去重，导航和推荐列表保持原有顺序。普通比较在没有明确文章配对时可按路径、章节和原文取两段。固定比较优先于普通工程问题、实验解释和正文检索，手选章节、选区、实验直达和已有工程记录重选仍保留各自入口。
- [固定比较](../server/src/comparison.ts)覆盖单工具超时与整项任务取消、本站与教程检索、大促期间两类页面的采样率。每项由服务端核对当前快照中的原句，本站检索来自已校验的工程记录。每条候选自带适用的结论，替换依据时同时替换说法。枚举两组可选组合，在 1200 字节的原句预算内优先覆盖两方，同一节内重叠范围只计一次。仅使用已选原句编排答案，证据不足时逐项留空。两项采样率均为 10% 的说法还会按条件核对原文中的数值。
- [比较卡](../src/component/chat/ComparisonEvidence.tsx)随本次回答携带两组公开选项，编号只分给已选项。链接经版本、发布状态、锚点和本站幕后固定入口检查。重选时 `POST /api/chat` 只额外带 `reselect: {version, picks}`。每个位置只能指定该组依据的 ID 或 `null`。服务端从原问题与同版本快照重新构造候选。旧回复、待发草稿和实验状态不随之修改。普通生成仍用 [StreamingMarkdown](../src/component/chat/StreamingMarkdown.tsx) 做基本的词面过滤。
- [交叉引用试验](../server/src/supplement.ts)由 `AI_CROSS_REFERENCE` 控制，默认关闭。只接首次检索结果中形如「遵循《前端工程规范》3.3 的数据大屏例外。」的单一明确条款。原文以这条引用结束时，已有资料不含具体规定。关闭时指出缺口。开启且有额度时，模型只可返回 `lookup`、`clarify` 或 `stop`，无生成查询和自定义条件的接口。查找目标从第一段的实际文字提取，只查当前公开快照内标题、节号和条件都匹配的原文。只接受一段、单个数值、适用对象及单位符合当前试验范围的规定。保留初始引用与命中的原段，不递归追查。
- 每题最多一次额外决策（12 个输出 token）、一次站内读取、5 秒、预估 0.005 元和 1600 字节证据。仍受 [Turn](../server/src/budget.ts) 的通用配额、工具次数和幂等控制。重复动作合并，缺少依据、规则不唯一、条件越界、取消、超时或预算不足时停止。试验记录已读位置、待查条件、结果、用量和余量。回复拆解只接收公开位置、适用条款、停止原因、剩余次数和时间。不会把全文或用户问题复制进观测事件。
- `npm run test:retrieval` 每次用模型替身核对三个固定比较和独立测试材料。真实本地复测先执行 `npm run build`，在本机 `127.0.0.1:39322/v1` 运行已安装的 OpenAI 兼容模型服务，执行 `node --import tsx scripts/evaluate-comparisons.mjs <本地模型ID>`。脚本不读取线上凭据，拒绝重定向。模型预热一次后，在相同快照比较单次检索、固定分解和按需补查。[逐题评分与启用判据](../scripts/lib/evaluate-comparisons.mjs)仅输出该配置的评测结论，不改线上配置。[公开样例](../scripts/lib/comparison-cases.mjs)在内存里逐题组装，不进入真实目录或发布快照。

### 工程取舍与公开依据

- [构建脚本](../scripts/lib/engineering.mjs)从已发布的语序实验、全文与检索、调研台三篇文章和 RAG 教程核对出处。本站实现关联 [jayzou 项目](../src/content/projects.ts)、[rag 说明](../shared/explore/site.ts)与[本站幕后 G03](../src/component/inside/inventory.ts)。记录含标题、材料类型、回答、限制和带章节的摘录。未公开的情况不补写。新增的 `rag-schema` 锚点沿用教程原有节点与代码。
- [补查实验摘要](../shared/ai/crossReferenceStudy.ts)只收录分组计数、实验条件、决策对照、失败记录和代码默认值。[项目页](../src/component/Projects.tsx)静态渲染，按 `#aju-cross-*` 展开「本站与阿橘」并标记对应记录。构建时逐格核对分组表、逐项核对六个锚点与可见原文，并读取无开关覆盖的 [API 配置](../server/src/config.ts)核对默认值。内部报告、工作目录、评测题及模拟条款不作为站内检索材料。
- [补查问答](../server/src/crossDecisions.ts)沿用本站工程记录所在的分片，三条记录按答全题数、始终查找对照、代码默认值选取不同的首项依据。公开路径为 `/projects/`，只扩展工程卡与阅读索引，普通文章路径契约不变。服务端核对快照中的记录、所属分片文章和内容，重复、缺失或跨版本的记录不能作为依据。客户端按索引校验锚点。版本或锚点不符时提示缺口。历史题集版本独立于本次构建的知识版本。
- 语序实验仍用 `data-knowledge-exclude` 排除测试表格。[计数核验](../scripts/lib/knowledge.mjs)只认登记章节内的一张排除表，逐格核对三组问法和改动前后的次数。结构化记录随文章写入服务端分片的 `decisions` 字段，参与内容版本计算，不参与目录和正文打分。发布状态、锚点、原句、表格、项目或教程定义不一致时构建报错。`check:content` 再从产物校验一次。
- [服务端](../server/src/engineering.ts)在普通聊天中按对象和问题匹配记录，区分历史实验、本站实现、教程示例和一般建议。明确选段、手选文章出处和探索实验保留原流程。命中时用现有直达消息流，不请求模型。未匹配的普通问题仍走原有路由。记录缺失、版本不符、未公开动机或线上规模问题会说明限制。
- [证据卡](../src/component/chat/DecisionEvidence.tsx)使用消息元数据 `decision`，按当前阅读索引核对版本与可用锚点。文章链接由目录和锚点构造，本站入口由本地项目和技术条目决定。重选时只在界面预览，确认后用原问题和 `correction: { id, version }` 另起一轮。普通跟问只附 `previousDecision` 的标识和版本，服务端从快照重新取证，不接收浏览器给出的结论。旧消息、编辑中的草稿不会被覆盖。
- [检索评测](../scripts/lib/evaluate-decisions.mjs)覆盖定位、依据重选、失效和普通概念查询。另在内存副本里放回三行计数，观察教程排名。正式快照必须让概念教程和支持句排第一，不要求未来的算法在污染样例上继续出错。另见[接口测试](../server/tests/engineering.test.ts)和[浏览器测试](../tests/e2e/engineering.spec.ts)。

### 学习路线、进度与导读复用

- `shared/ai/study.ts` 复用 `readingLinks` 的续读关系，学习计划优先沿这条路径延伸，再补充其他关联。该文件还维护文章间的学习关系、选读和练习锚点、思考题及主题别名。标题、摘要、分组和发布状态仍从 catalog 读取。运行 `npm run test:retrieval` 会核对当前知识快照中的关联两端、重点与练习锚点，并验证双来源解释。若新增关系，需同时检查阅读方向、目标锚点和提示内容。
- `src/lib/ai/learning.ts` 识别明确的规划、调整、续读和关联请求。按每步约五分钟、最多五步安排选读。初学者可以先补背景，熟悉或偏好先练的读者从重点开始。沿登记的关联去重扩展，剩余位置按同系列顺序推荐。无法判断目标时让读者选择。学习时间是选读建议，不是整篇文章耗时。
- `ChatWorkspace` 在本地生成路线消息。传输层过滤这些提问，仅当明确按序号或指代追问时提供列表引用。跨篇讲解由服务端按文章标题和主题别名重新取证，学习关系用作组织线索，仍需两篇原文支持。学习目标、反馈和进度不送到模型。路线面板只提供手动跳转和导览预览。
- `useStudy` 通过 `jay-learning-v1` 保存一条当前路线、最多 100 个已完成文章 ID 和一处版本化书签，监听同源存储变化。仅跟随已开始的路线进入文章时，`StudyProgress` 在有效章节停留 600ms 后写入位置。完成动作需读者确认，续读优先可用的未完成书签，其次按路线找未完成步骤。知识版本不一致时复核推荐锚点，缺少索引时退回文章开头。隐私模式使用内存，不改写普通路线。新对话不会清除学习记录。
- RAG 短练习沿用 `studyRequest`、`StudyCard` 和本地消息过滤。对漏召回与错引的困惑或直接练习请求返回 `topic: 'diagnosis'`。明确要阅读路线时保留原卡片，提供独立入口。仅打开练习时加载 `RagPractice`。原文取自 `ragNodes`，只链接当前索引确认过的锚点。
- `shared/ai/ragPractice.ts` 调用 `ragLab.replay`，依次检查候选是否有周日原文、编号是否指向它、回答时间是否一致。首次进入实验或新题就固定预测和出题顺序。误判缺原文先找候选，预测正确先核对合段中的时间。只对新题首次提交的判断和依据联合计分。跳过可回补，回看不改分。计时从选定条件开始，到答完全部新题首次进入回顾时冻结。
- 10 分钟版可选按错因练习。`submitRound` 只对首次判断和依据联合判分。错选依据先练定位，判断错时按缺原文、错引、编号不存在、时间不符或误判支持分支。下一题只改一项，按回答与实际展示的候选去重，已打开的题不变。固定题序使用相同反馈。闭卷阶段隐藏练习材料，使用另一组时间与编号，全部提交后才按首次错因统计复发题数。两段计时和重试只在弹窗中。
- 练习不占用当前路线。`useStudy.ts` 复用同源更新、临时模式和写入失败后的内存回退，`jay-learning-rag-check-v1` 仅存手动确认的 `true`，撤销时移除。预测、作答和用时只在弹窗内。追问经草稿确认，跨站使用 `blindPathFor(learningLinks.diagnosis.question)` 和 `noreferrer`。判分及分支见 [单元测试](../server/tests/ragPractice.test.ts)，操作边界见 [浏览器用例](../tests/e2e/rag-practice.spec.ts)。
- `server/src/insightCache.ts` 只保存经契约、路径、版本和来源校验并正常结束的公开导读。缓存范围为单个 API 实例，模型、提示和输出契约在该实例内固定，键为知识版本和文章路径。相同请求共享在途生成，首个请求中断或失败时等待读者回退到原文。缓存命中仍经过公共接口限流，不再申请付费任务或记入模型用量。按最近使用顺序淘汰，`AI_INSIGHTS_CACHE_SIZE=0` 同时关闭复用与合并。

### AI 用量与降级

`server/src/config.ts` 校验 [API 环境变量](../server/.env.example)。`AI_ENABLED=false` 时无需密钥。生产建议同源 HTTPS 反向代理，设置 `NODE_ENV=production` 和精确的 `ALLOWED_ORIGINS`。网关需关闭 SSE 缓冲、禁止共享缓存、传播断开信号并限制连接与请求速率。默认取 TCP 对端地址。仅在源站受保护且最后一跳代理**覆盖**客户端传入的 `X-Real-IP` 时，将 `AI_TRUSTED_PROXY` 设为该代理精确 IP。未配置时经同一代理的访客共用 IP 限额。

只有服务端显式设置 `NODE_ENV=development` 时，`Budget` 和 `Turn` 跳过请求频率、次数、并发、token 和费用检查，不向供应商传递本站的输出上限。开发环境仍然记录预估和实际用量，保留 `AI_ENABLED`、请求体校验、幂等、超时、步骤和工具调用保护。供应商照常计费。生产、测试及未设置 `NODE_ENV` 时采用下列策略。

1. 除公开的 `GET /api/activity`、`GET /api/desk-weather`、签名写入 `POST /api/activity/presence` 和单独限流的 `POST /api/desk-cat/interact` 外，`/api/*` 在读正文前检查按 IP 的滚动一分钟额度与请求体大小。签名 Cookie 使用 HttpOnly、SameSite=Lax、生产 Secure。付费任务再检查会话、IP 和全站并发，滚动分钟与北京时间自然日次数。短时限流返回 429 和 Retry-After，日额度用尽转本地。客户端每次操作发送新的 Idempotency-Key。同 IP、同入口、同键在有效期或任务执行期间返回 409，不重复调用，也不存储和重播回答。主动重试重新计量。无键的旧客户端仍受配额限制。
2. `server/src/budget.ts` 使用 Node 内置 SQLite。每个模型步骤在 BEGIN IMMEDIATE 事务内检查有效任务、会话和分入口日 token（单个入口的日 token 可设为 0 以单独停调）、全站日 token、日费与月费。进程共享本机文件，禁止多机各自计量。账本不可用则停止付费调用，网关仍需独立防刷。并发租约在结束或断开时释放，崩溃后按模型超时加一分钟失效。计数器按请求登记，模型步数和实际成本分开。
3. SDK 中间件逐步估算消息、工具、返回结果及格式的 UTF-8 字节数，另留 256 余量，按完整输入价和允许的最大输出预留。该估算可能提前拒绝长文本。单次调用输出取总上限、场景上限与本轮剩余额度的最小值。节省模式进一步收紧，禁止下一步模型生成。禁用 SDK 自动重试。兼容接口启用 include_usage。普通响应和流末帧均按原始输入、输出及缓存命中结算一次，金额按微元向上取整。缓存未配置折扣时按全价计。单价、上游统计或超出估算的差异可能造成超额，需要单独配置云端硬限制并预留余量。
4. 缺失或异常用量、取消、超时及结算失败保留未决预留，不再开启下一步。用量按调用开始时的北京时间计入相应日、月，跨周期自然移出限额。通过 [README 的汇总命令](../README.md#ai-成本与隐私) 同供应商账单核对。没有可靠凭据时不自动退款。请求记录保留约两天，调用记录约 62 天，按流量惰性清理。账本含签名密钥、HMAC 标识、时间、模型、入口和计量数据，禁止公开下载。业务日志只输出固定错误类型、请求 ID 或阈值日期。网关另需屏蔽查询参数、Cookie、鉴权头及请求体。
5. 聊天、实验讲解、文章导读和练习通过流返回本地检索、实验事实、原文章节或作者提示。导览使用已标明来源的 JSON 回退。已出现的部分文本在意外中断时保留以便手动重试。健康检查展示启动时启用的服务，不能据此判断剩余额度。

浏览器历史不作为模型权限。仅将有界的用户问题传给模型，上一组来源和探索主题需经公开快照或登记表重新解析。工具输入使用严格 Schema，输出只接入预设组件。模型 Markdown 不加载图片，不执行 HTML，仅允许已知站内页面。实验提案须验证参数并由用户确认。虚构简历仅用于测试。助手页不保存选项统一拦截草稿、延时写入和离页写入。

文章静态正文保持现有 MDX 渲染。正文图片指定固有尺寸，首图保持 eager，其余图片（含 ArticleImage）默认 `loading="lazy" decoding="async"`；流程图为按需渲染预留空间，两者可在独立对话框中放大，流程图预览初始适应宽度，按钮、Ctrl 或 ⌘ 加滚轮和双击均可缩放。AI 导读通过固定浮层按需加载，同文来源复用目录的定位和返回逻辑，关闭时取消未完成请求，同次文章阅读内复用已完成的结果。动态回复使用 react-markdown 的 AST 渲染，不启用原始 HTML 或客户端高亮器。已知站内链接走 SPA 导航，外部链接和远程图片仅保留文字。脑图从校验后的章节树构造，使用独立容器和 strict 安全级别。

## 站点实现知识与模型边界

- `shared/explore/site.ts` 按稳定 ID 组织公开实现说明、典型问题、关键词、读者操作、源码路径、关联主题和导览步骤。目标区分知识讲解、可调实验、助手观测和文章记录。小猫与图谱沿用 `features` 的说明与源码，控件和版本仍从功能定义读取。阅读路径由导览步骤的专题 ID 经技能目录和文章目录解析。
- 助手页先通过 `server/src/direct.ts` 处理明确的站内查找、项目入口、问候、公开联系方式、实验定位和导览请求。直达沿用来源和 IP 防刷限制，跳过付费准入，使用同一消息流，标明 direct，不伪造模型事件。解释类问题仍使用 `siteContext.ts` 的公开事实和受预算约束的模型路径。实验快照继续走独立分支。指代不清时优先用站内原文候选澄清。手选章节仅发送路径和锚点，由服务端核对已发布快照。
- 助手页只在导航栏渲染小猫，首条助手回复只显示「阿橘」的文字署名。静态 HTML 和首次渲染使用相同的输入框提示，挂载、回到窗口和新对话时按本机时间问候。`useGuideActivity` 根据输入框焦点、草稿是否为空和 `ChatTrace` 的阶段变化，通过布局向 `InteractiveCat` 传递状态枚举。页头不读取对话正文。短请求跳过短暂的等待姿势，停止、出错和离页时取消反馈。打开探索时恢复原有指针跟随，系统减少动态效果时关闭状态动画。
- [助手欢迎页](../src/component/chat/ChatWorkspace.tsx)在隐私提示下展示三条任务示例、公开回放、原有三个快捷问题和可展开的 `HomeSkills`。已有章节引用时隐藏任务示例。项目页经一次性路由状态带入语序问题，有引用时先确认是否替换，切换话题后不附带原章节。展开或进入探索时挂载技能预览。所有问题与编辑重问共用草稿处理。聚焦时随输入区和可视视口变化调整滚动，让草稿和发送键一起可见。学习路线通过提问、文章出处的「查看学习路线」或文章内的返回链接打开。闭包实验链接指向已核验的原文章节。卡片的时长调整先在组件内预览，确认后同步更新这条本地消息中的路线和有序引用。点击「开始学习」才会采用路线并导航，替换已有路线前需要确认。
- 公开回放复用 [replyReplay](../src/content/projects.ts) 和懒加载的探索面板。通过助手页的链接打开时，只把来源页面的历史条目标识写入路由状态，触发元素保留在布局内存，退出或后退时恢复焦点。刷新后不冒充本轮记录，恢复的最后一条普通回复可查看公开样本。[入口回归测试](../tests/e2e/assistant-entry.spec.ts)覆盖两条键盘路径、草稿、临时模式和延迟加载。
- `useChatFollow` 将新的问题作为滚动边界。`ResizeObserver` 触发的滚动校准放到下一帧，切换问题或卸载时取消，避免 WebKit 在同一轮布局中重复触发观察。读者上滑暂停跟随，点回到最新后继续跟随。打开来源前临时记住列表折叠状态和阅读位置，返回时恢复。临时对话不保留跨页面的阅读位置。
- 输入框左下角的「新对话」会中止生成，`useChatUndo` 在内存中保留上一段消息、草稿、引用和阅读位置 8 秒。焦点、悬停、后台和输入框内的确认区会暂停倒计时。出现两份不同的草稿时用 `ChatDecision` 原位对比和选择，发送或切换保存模式会丢弃快照。撤销不重发问题，不恢复生成。
- 空白会话可直接切换保存模式。已有消息、草稿、引用或撤销机会时由 `ChatDecision` 在工具栏下方说明影响，确认后才切换。取消与 Esc 会把焦点还给入口，点击外部不抢焦点。即时写入和延迟写入都反馈存储失败，临时模式阻止后续写入。
- 新增主题时扩展 `shared/ai/siteTool.ts` 中的 `siteTopic` 枚举和目录，补充 `server/tests/site.test.ts` 的匹配与引用校验。卡片与工具使用相同的主题 ID，站点根据目录解析实际目标。公开文件名只作说明，浏览器源码面板保留显式的静态导入，不接受外部路径。
- 运行入口 `server/src/server.ts` 使用真实模型。启用生成时缺少凭据会阻止启动。关闭生成或配额不足时返回站内材料。文章实验和本地导览仍可独立使用。自动化使用 `server/tests/preview.mjs` 在编译后的应用中注入 `fixture.ts`，适配器测试在 HTTP 边界替换上游响应。两个测试入口都不随 API 发布。健康检查返回 `provider`，不验证上游凭据有效性。

### 助手探索卡片与 Agent 站点工具

1. `ChatWorkspace` 的快捷提问先填入助手页输入框，主动提交后复用 SSE、重试和会话存储。`client.ts` 从上一轮校验过的卡片提取 `previousTopic`，服务端重新检查枚举。它只用于消解追问，不授予导航或实验调整权限。
2. 对于需要讲解的站点问题，`server/src/siteContext.ts` 识别明确的站点请求，`llm.ts` 在第一步指定 `exploreSite`，其余普通聊天由模型选工具。参数限定为主题和 `open`、`locate`、`related`、`guide`。命中明确意图时按服务端解析的目标生成结果，工具返回目录说明和最多四个关联 ID。调用后的模型步骤只生成文字。实验面板内仍仅允许受控提案。
3. `SiteCard` 按需加载，以本地目录为准过滤关联项并决定入口。`ExploreEntry` 只在点击时接收目标，原件走观察视图，参数和对话实验使用独立副本，文章生成打开选文入口，知识条目就地展开。已有面板时先确认切换，关闭后恢复触发按钮焦点。导览复用已有预设和路线编辑器。
4. `toolTrace` 和 `ChatLabs` 使用同一工具名及输出契约。时间线只记录工具序号、名称与阶段等统计。分享实验不包含问答或工具参数。浏览器回归见 `tests/e2e/site.spec.ts`，模型协议与意图边界见 `server/tests/llm.test.ts` 和 `server/tests/site.test.ts`。
