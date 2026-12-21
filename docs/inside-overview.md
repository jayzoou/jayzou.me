# 这个博客是怎么做的？

这是对 `/inside/` 的新版产品提案。核对范围是当前本地工作区。下文把已经存在的功能和建议的阅读方式分开，保留[第一版设计](./inside-plan.md)供回看。

## 一、读者刚刚看到了什么

读者在《会 Vue，怎么写 React？》里改过代码，又问阿橘一个问题，看见回答逐段出现。他想把其中一个功能做进自己的博客。他能描述刚才的体验，未必知道要搜 Shiki、Worker 还是 SSE。

这个页面首先应该让他看到网站的全貌，认出刚才用过的功能，知道每种技术负责哪一步。等他打算自己做，页面还得告诉他哪部分可以单独拿走，哪部分依赖别的能力。

### 旧页哪里让人迷路

- [机身的五个零件](../src/component/inside/Workbench.tsx)讲得清一篇文章的故事，但 React 负责界面、MDX 负责写作、SidePages 负责生成页面、AssetTally 参与优化、千问参与生成回复。五者并列，读者很难判断从哪个开始，哪些可选。
- [页面顺序](../src/component/inside/Inside.tsx)让人先学会操作机器，再选实验，最后才见到全站问题。找代码高亮的人要跳过点赞实验，找站内检索的人很容易把答案归给千问。
- [现有索引](../src/component/inside/PartsIndex.tsx)按每页 8 问分页。96 问分成 12 页，适合查已知细节。想知道网站用了什么，读者还得自己把答案拼起来。
- 「拆开看看」已经能定位当前组件、观察生成过程、追踪一条真实回复。总览页更适合回答这些功能之间的关系，现场操作可以交回原入口。

## 二、首页只做一件事

入口名保留「本站幕后」，标题改为「这个博客是怎么做的？」。标题下面先交代一条贯穿全站的线索。

> 我用 MDX 写文章，SidePages 在构建时生成静态网页。打开后，React 接手交互。问答和实时动态再访问服务端。

默认显示功能对照。每行左侧是读者见过的东西，右侧是两到三个「技术名＋它做的事」。选择一行，原地展开一段说明、一个可复用的起点和对应的实现细节。默认合起所有行，读者不用点击就能读懂主干。下表列出内容范围，首屏取各行最重要的几项。

| 读者见过的功能 | 本站怎样实现 | 点开后的真实落点 |
| --- | --- | --- |
| 生成网页 | MDX 写正文，TypeScript 目录组织文章，Vite 编译，SidePages 生成 HTML，React 19 接管，React Router 按需切页 | [构建入口](../scripts/build-site.mjs) · [浏览器与服务端入口](../src/main.tsx) |
| 阅读文章 | rehype 生成锚点，ResizeObserver 监听布局变化，按帧计算阅读位置。KaTeX 排公式，Mermaid 按需画图，GFM 解析表格 | [文章布局](../src/component/ArticleLayout.tsx) · [滚动定位](../src/lib/observePagePosition.ts) |
| 代码示例 | Shiki 在编译时高亮，CodeBlock 负责展示与复制。编辑器用 Worker 转译 TSX，独立的 iframe 执行预览 | [高亮配置](../vite.config.ts) · [复制](../src/component/CodeBlock.tsx) · [在线练习](../src/component/posts/react-for-vue/play/) |
| 互动教程 | React 管状态和步骤，SVG 画全景，Floating UI 定位提示，Web Animations API 移动词块。部分文章才加载 Vue 或训练用的 Worker | [回放](../src/component/lab/Playback.tsx) · [全景图](../src/component/panorama/FlowMap.tsx) · [猫门网络](../src/lib/lab/catDoor.ts) |
| 首页与动态 | SVG 和 requestAnimationFrame 驱动阿橘，Git 提供文章日期，Hono 缓存 GitHub 事件，SSE 推送更新。技能图谱、项目展示和「在用」各有自己的数据来源 | [小猫](../src/component/InteractiveCat.tsx) · [文章动态](../scripts/recent-articles.ts) · [动态客户端](../src/lib/activityStream.ts) · [工具关联](../src/content/toolRelations.ts) |
| AI 问答 | parse5 导出文章知识，中文分词和 BM25 找段落，按需调用千问。AI SDK 组织消息，SSE 传输，React 更新气泡 | [导出知识](../scripts/export-knowledge.mjs) · [检索](../server/src/retrieval.ts) · [生成](../server/src/llm.ts) · [聊天](../src/component/chat/ChatWorkspace.tsx) |
| 拆开看看 | React Portal 挂面板，组件注册和 useSyncExternalStore 同步目标，构建记录连接文章与原稿，URL 复现选择 | [探索面板](../src/component/explore/ExploreHost.tsx) · [目标注册](../src/lib/explore/targets.ts) · [文章记录](../scripts/article-trace.ts) |
| 优化与发布 | AssetTally 分析资源并优化预加载，预算脚本检查体积，Playwright 验证交互，GitHub Actions 按同一提交打包静态站与 Node API | [实测记录](./assettally.md) · [预算](../scripts/check-performance.mjs) · [发布流程](../.github/workflows/check.yml) |

### 读者不用猜技术属于哪一层

展开后再写清使用范围。**站点共用**包括 React、TypeScript、React Router 和全局 CSS。**编译时**用到 Vite、MDX、SidePages、Shiki、AssetTally。**按功能加载**包括 Mermaid、Vue、TSX 编辑器和训练 Worker。**服务端**包括 Node、Hono、检索、模型适配和 SQLite 用量账本。**工程维护**包括 ESLint、TypeScript 检查、Node 测试、Playwright 和 GitHub Actions。同一项技术可以承担多个角色，分别写在实际发生的地方。

界面风格也有对应的实现。全局 CSS 管颜色、排版、布局、正文和代码，CSS Modules 隔离组件，UnoCSS 补局部工具类，Lucide 提供图标。手写签名、跟随视线的猫和技能图谱分别讲 SVG 路径、坐标和曲线布局。细节归到具体功能，不单开一面工具墙。

## 三、让一个问题有三种深度

以「代码示例」为例，第一眼就能看到谁负责高亮、复制和运行。展开一行，直接回答想仿做的人。

> 只想在文章里贴一段能复制的彩色代码？接好前两步就够了。

1. **读代码。** MDX 中的围栏代码经过 `@shikijs/rehype`，用 Vesper 主题生成带颜色的节点。可以打开「原稿 / 最终 HTML」对照，关掉脚本仍有颜色。
2. **复制代码。** MDXProvider 把 pre 映射给 CodeBlock。它从节点中取出原有文本，交给 Clipboard API，保留缩进。聊天里的代码走 react-markdown，也复用复制组件，浏览器无需运行 Shiki。
3. **改代码并运行。** 《会 Vue，怎么写 React？》额外提供 textarea、TypeScript Worker、沙箱 iframe 和 MessageChannel。把这个成本留给真正需要改代码的文章。

再往下才是 C01–C13 的问题。想看具体实现的人可以选「哪行代码会亮」，到算法实验现场，再从原问题回到对照表。

### 同一个词可以找到两种用法

搜索 `SSE` 时先保留两个相关功能的完整行，让读者能比较。展开后问题列表只列对应内容。

- **AI 问答**。需要生成的分支由 Hono 接收请求，AI SDK 的 streamText 读取模型输出，toUIMessageStream 整理事件，[createUIMessageStreamResponse](../server/src/stream.ts) 输出 SSE。[PortfolioChatTransport](../src/lib/ai/client.ts) 基于 DefaultChatTransport，useChat 更新消息，各个气泡按消息内容渲染。逐次读取、消息增量与界面刷新不一定一一对应。
- **首页与动态**。Hono 推送项目和状态更新，[浏览器](../src/lib/activityStream.ts)通过 fetch 和 TextDecoderStream 读取单行 JSON 事件，也能用普通快照。这里没有模型生成。

搜索 `Worker` 同理，读者同时看见代码转译和小模型训练。搜索「代码高亮」优先落到 C01。用 `C10` 或 `compiler.worker.ts` 可以直达更具体的问题。技术名只在对应功能内解释一次，避免悬浮线条和整屏同时高亮。

## 四、另一种读法叫「我也想搭一个」

这是同页的第二种阅读顺序，复用同一份内容。每一步有一个做完就能看到的结果。除基本发布外，后续能力按目的选择。

| 想做到哪一步 | 建议从哪里开始 | 做到这里就可以停 |
| --- | --- | --- |
| 发布第一篇文章 | 参考 [目录](../src/content/catalog.ts)、[MDX 编译](../vite.config.ts)和 [SidePages 配置](../scripts/build-site.mjs)，用一篇文章打通静态输出 | 直接打开文章地址能看到正文、标题和摘要。只做静态阅读时可以先用静态托管，不必运行本站的问答服务 |
| 让技术文章易读 | 加标题链接、手机排版、CodeBlock 与 Shiki。长文再加跟随目录，有公式再加 KaTeX | 一段代码能复制，一节内容能分享，窄屏读完整篇不横向溢出 |
| 插入可操作的例子 | 从 [两个计数器](../src/component/posts/js-core/counter.ts)开始。在 MDX 引入组件，先把状态、操作和重置讲清楚 | 点一只猫，只有它的计数变化。此时仍然可以只部署静态文件 |
| 做出个人风格 | 先从手写签名、猫或一份项目清单选一个。需要 GitHub 动态时再接 Hono 接口 | 无实时数据也能阅读首页。动态服务恢复后可以更新列表 |
| 让助手会引用文章 | 从最终 HTML 提取章节，先检查检索能否回到原文，再接千问与流式消息。单独处理超时、取消、费用和降级 | 明确查找可以直接命中。解释性问题能逐段显示并回到正确章节。发布时校验静态页和知识快照版本 |

以上是新建类似站点的建议顺序。当前仓库的完整构建会继续导出知识并构建 API。文案须区分「做一个较小的版本」和「原样运行整站」。

## 五、旧内容怎样安放

按当前 [catalog](../src/content/catalog.ts) 统计，有 8 个分类、31 篇 published 文章、2 个系列。[原问题库](../src/component/inside/inventory.ts)有 96 条记录，引用 169 个去重文件，盘点时这些文件均存在。这是工作区快照，文件存在不保证每句说明永久准确。

| 功能 | 首要归属，沿用原编号 | 数量 |
| --- | --- | ---: |
| 生成网页 | A05–A06、B01、E01–E07 | 10 |
| 阅读文章 | B02–B10 | 9 |
| 代码示例 | C01–C13 | 13 |
| 互动教程 | D01–D13 | 13 |
| 首页与动态 | A01–A04、A07–A09、I06 | 8 |
| AI 问答 | F01–F13、G01–G12、I05、I11 | 27 |
| 拆开看看 | H01–H07、E08 | 8 |
| 优化与发布 | I01–I04、I07–I10 | 8 |

每条问题只有一个主要归属，可以在其他功能下引用。AI 的 27 问再按「找原文、生成与传输、聊天体验、学习与成本」分组。旧编号留给检索和维护，不要求访客先读懂分类字母。

- **博客机**保留在「生成网页」的「动手拆一篇文章」中。可从旧地址直接进入，同一时刻只展开一个体验。
- **四个实验**跟随对应功能。高亮对照随代码示例，流式回放随 AI 问答，双框架和训练随互动教程。先给结论，再由读者选择是否动手。
- **拆开看看**负责现场。比如从总览进《简明JavaScript》的文章生成记录，从问答进一次公开回复的回放。反向入口能回到总览的具体功能。
- **源码与链接**保留现有 `?item=highlight#parts`、`?part=stream#lab`、`?part=react#machine`。直接访问旧链接时先展开其父级，再定位原目标。返回时保持之前的查询与位置。未合入公开分支的本地文件先显示路径，发布时再核对外链。

### 这次盘点发现的内容差距

1. [AssetTally 0.2.0](./assettally.md) 会按条件优化静态 HTML。实测中的预加载与历史手动拆分应分开写。旧实验《简明JavaScript》少下载 12.58% 来自人工拆分依赖。新版测试的五页合计多 88 B，不能拿这两组数字直接比较。更新 I01、E04 和旧机身实验说明。
2. A04 应包含首页、独立时间线、动态推送和快照回退。I06 要区分本机 Hooks 和[可选的线上状态同步](../server/src/publicPresence.ts)。线上是否启用需单独确认。
3. D07 可以补上[缓存推演](../src/component/posts/frontend/CacheLab.tsx)。文中模拟的 HTTP 行为不能当成本网站的线上缓存策略。
4. 标明实际使用范围。Vue 运行在指定教学例子里。Transformers.js 与 MCP 有离线实验或教学回放。主站问答的章节检索以本地索引和 BM25 等方法完成。千问是可配置的生成分支，[默认模型](../server/src/config.ts)为 qwen-plus。看到流式文字也可能只是站内直达。

## 六、怎样让它清楚，又有自己的样子

延续原站的签名、阿橘和暖橙色。页面顶部留给标题和一句话介绍。正文像一本带索引的制作笔记，每行只放一个图标、一项功能和动作明确的技术名。展开时同一行下方出现说明。真正的动态发生在使用者选中的例子里。

桌面按列对齐功能和实现。手机把功能名放在第一行，技术和动作自然换行，不依赖横滑与悬停。收起内容后焦点留在原行。按返回键先回到上一层选择。搜索、展开和切换读法均支持键盘。

### 实现顺序和验收

1. 复用现有问题的稳定 id，增加按功能组织的元数据，包含主要问题、技术与作用、示例入口和最小实现。保留当前索引的原始数据，新增校验确保 96 个 id 无遗漏、没有重复归属。搜索以实际作用和别名建立反向关联，不要把每个标签当成依赖包。
2. 先实现总览和阅读顺序，再接现有实验。所有核心对照、问答和文件路径随静态 HTML 到达。博客机、回放与训练仅在需要时加载，详情能通过原生 details 阅读。检查查找、分享、历史返回、入口焦点、无脚本和手机。
3. 上线前先做一次找答案的试读。看完首屏，读者能否说出正文从哪里来、谁让按钮生效、谁回答问题？想做高亮和复制，能否判断用不用在线编译器？搜 SSE 能否区分聊天和动态？只想写博客，是否知道第一步可以先省去哪些服务？这些是待验证的设计目标。

建议先验证这四个任务，再决定是否增加新的演示。只要读者还得先学操作说明才能看见技术与功能的关系，首屏就应该继续精简。
