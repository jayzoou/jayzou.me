# 本站幕后 · 全站技术索引

这份清单给[阿橘的博客机](./inside-plan.md)做内容底稿。每一行都可以从页面上的一个位置或一个动作进入。第三列记录当前仓库的实现和证据，最后一列是建议的演示，有些可以直接跳到已有功能。编号方便讨论，产品中用稳定的英文 ID 做链接。

**建议先试两条路线。** 想知道文章里的代码是怎么做的，从 C01 看起，走到 C10 自己改一行。想知道阿橘为什么能边想边答，从 F02 出发，走到 F08 按下停止，再看 G01 为什么有的回答根本没经过大模型。

## A　首页和站内导航

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| A01 | Jay 的签名如何一笔笔写出来 | [SVG 笔画](../src/component/HandwrittenName.tsx)沿字迹中心线绘制，[页头](../src/component/NavBar.tsx)用 sessionStorage 记录首页播放状态。 | 展开笔画，再按书写顺序合起来。 |
| A02 | 阿橘为什么一直看着我 | [InteractiveCat](../src/component/InteractiveCat.tsx)把指针换算成 SVG 内坐标，按 requestAnimationFrame 更新瞳孔和脸。IntersectionObserver 让离屏跟踪暂停。 | 用「拆开看看」观察坐标，再调灵敏度和转头幅度。 |
| A03 | 写字、等回答时，猫怎么知道 | [会话组件](../src/component/chat/ChatWorkspace.tsx)通过[向导状态](../src/lib/ai/guideActivity.ts)传递输入、等待、回复等阶段。小猫只拿到状态。 | 回放空白、输入、短等待、完成，观察哪些表情会跳过。 |
| A04 | 小书桌的文章和项目动态 | [Git 构建插件](../scripts/recent-articles.ts)从提交记录取文章日期，[Hono 接口](../server/src/activity.ts)缓存 GitHub 公开事件，[首页](../src/lib/useActivity.ts)合并两个来源。 | 模拟项目接口不可用，看看哪些内容仍在。提交日期和上线日期分开写。 |
| A05 | 系列、精选、总篇数和翻篇顺序 | [TypeScript 内容目录](../src/content/catalog.ts)描述发布状态和顺序，[列表逻辑](../src/lib/articleList.ts)与[翻页逻辑](../src/lib/articleNavigation.ts)派生不同视图。 | 点一篇文章，圈出同一条记录出现的所有位置。再用[话题权重](../src/lib/articleTopics.ts)对比加权排序和严格交集。 |
| A06 | 搜索、分类和返回原列表 | [ArticleIndex](../src/component/ArticleIndex.tsx)将筛选写入 URL，React Router 和[返回链接](../src/component/ArticleReturnLink.tsx)保留来路。 | 搜「订单 发货」，进入文章再翻篇，检查返回后保留的条件。 |
| A07 | 技能图谱如何排版、连线和缩放 | [布局](../src/lib/skillLayout.ts)计算位置，[贝塞尔曲线](../src/lib/skillCurve.ts)连接节点，[画布控制](../src/component/skills/useSkillCamera.ts)处理平移和缩放。 | 调曲线、切列表、再回图谱，追踪同一个技能。 |
| A08 | 项目页里的截图和可操作批注 | [Projects](../src/component/Projects.tsx)结合[项目目录](../src/content/projects.ts)、截图预览和组件内状态。句间示例用固定批注。 | 接受一次修改再撤销，说明这一步没有模型请求。 |
| A09 | 「在用」怎样和技能、项目、文章串起来 | [同步脚本](../scripts/sync-uses.mjs)按 Git 提交读取 setup，用 [Markdown 解析器](../scripts/lib/uses.mjs)提取数据，再由[关联表](../src/content/toolRelations.ts)反向查找。 | 选 VS Code，追到清单、配置出处和相关专题。 |

## B　阅读一篇文章

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| B01 | 文章里为什么能直接放组件 | [Vite 的 MDX 插件](../vite.config.ts)编译 Markdown 和 JSX，[MDXProvider](../src/component/ArticleLayout.tsx)为标题、表格、代码等指定组件。 | 在《简明JavaScript》里点两只猫，回到原稿的 `<Counters />`。 |
| B02 | 标题链接和旧书签为什么还能用 | [rehype 标题插件](../scripts/rehype-headings.ts)保留显式 ID、生成其余锚点，[HeadingAnchor](../src/component/HeadingAnchor.tsx)提供复制入口。 | 对照显式与自动生成的锚点，再复制章节地址。 |
| B03 | 目录怎么知道我读到哪一节 | [ArticleHeadings](../src/component/ArticleHeadings.tsx)收集 h2、h3，[位置观察](../src/lib/observePagePosition.ts)结合 ResizeObserver、按帧测量和二分查找。 | 边滚动边标出当前阈值、标题和父章节，观察页尾处理。 |
| B04 | 手机目录、章节箭头和阅读模式 | [TableOfContents](../src/component/TableOfContents.tsx)、[章节跳转](../src/lib/useChapterJump.ts)与[系列导航](../src/component/ArticleSeries.tsx)处理标题焦点、折叠区和查询参数。 | 切到直接阅读，跳转再翻篇，看哪些参数跟了过去。 |
| B05 | 宽表格为何不把页面撑开 | remark-gfm 和 [rehype 表格插件](../scripts/rehype-article-tables.ts)接入 [ArticleTable](../src/component/ArticleTable.tsx)，按实际溢出显示滚动反馈。 | 缩窄容器，用键盘横移，与代码块共用的边缘提示一起看。 |
| B06 | 数学公式如何排版 | remark-math 与 rehype-katex 在构建期排出公式，[按需样式插件](../scripts/rehype-math-styles.ts)给含公式的文章加入 KaTeX 样式。 | 从公式原文翻到排版结果，比较两篇文章的样式请求。 |
| B07 | 文章中的流程图 | [ArticleDiagram](../src/component/ArticleDiagram.tsx)经 [useMermaid](../src/lib/useMermaid.ts)按需渲染 Mermaid。等待时保留空间。 | 并排看图表定义和图形，标出首次加载的时机。 |
| B08 | 图片为什么先占好位置 | [rehype 图片插件](../scripts/rehype-images.ts)和 [ArticleImage](../src/component/ArticleImage.tsx)处理尺寸、首图优先和后续图片的延迟加载。 | 在慢加载示意中切换尺寸占位，看文字是否被推走。 |
| B09 | 图片、图表和项目截图放大 | [MediaPreview](../src/component/MediaPreview.tsx)复用原生 dialog、指针事件和缩放状态，[弹窗钩子](../src/lib/useModalDialog.ts)管理生命周期。 | 双击、拖移、Esc 关闭，检查焦点回到哪里。 |
| B10 | 同一套页面在不同宽度下怎么排 | [全局 CSS](../src/styles/index.css)分管变量、布局、正文、代码，局部用 CSS Modules 和 [UnoCSS](../uno.config.ts)，图标用 lucide-react。 | 选中一段正文，分别显示继承的排版规则和局部覆盖。 |

## C　代码示例、源码与运行

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| C01 | 文章代码示例为什么一打开就有颜色 | [@shikijs/rehype 与 Shiki](../vite.config.ts)在编译期用 Vesper 主题分词，颜色落在静态 HTML 的 span 上。行内代码不经过整块工具栏。 | 在「文章生成」切换纯文本、高亮和 HTML，关闭页面脚本后再看颜色。 |
| C02 | 复制为什么能保留缩进 | [CodeBlock](../src/component/CodeBlock.tsx)递归提取 React 子节点文本，只去掉末尾一个换行。[Clipboard API](../src/lib/useClipboardFeedback.ts)负责写入和失败反馈。 | 用可见空格对比原稿与复制结果，证明没有混入按钮和标签。 |
| C03 | 长代码能横滑，工具栏仍可用 | [useScrollEdges](../src/lib/useScrollEdges.ts)监听尺寸和滚动，溢出时给 pre 开放键盘焦点。[代码样式](../src/styles/code.css)把工具栏留在滚动区外。 | 收窄代码框，左右滚动并观察提示箭头。 |
| C04 | 为什么有时标 JavaScript，有时标 Vue 或 React | 语言名来自编译保留的 class。[框架对照组件](../src/component/posts/react-for-vue/Lesson.tsx)用 React Context 覆盖 [codeLabel](../src/component/codeLabel.ts)。 | 比较同种语法在对照教程中的两种标题。 |
| C05 | 算法每走一步，哪行代码会亮 | [Source](../src/component/posts/algorithm/Lesson.tsx)把步骤对应的行号写进 data-line，[CSS](../src/component/posts/algorithm/experiments.css)选中 Shiki 的行元素。 | 在算法实验点「看代码」和「下一步」，同时展示当前行号。 |
| C06 | 为什么可以点读「一个赞里的 JS」 | [CodeMap](../src/component/posts/js-core/Overview.tsx)把手工标注的代码片段、解释和章节编号关联起来，能切回可复制原稿。 | 点一个变量，看看解释和「去试试」同时怎样变化。 |
| C07 | 教程里能换文件、选行、复制的源码窗口 | [Vite 的 ?lesson 插件](../scripts/lesson-source.ts)用 Shiki 生成 github-dark 颜色片段，[CodeReader](../src/component/panorama/CodeReader.tsx)按需取文件、截取行范围和重建文本。 | 在 AI 全景教程切换节选和全文，观察行号与复制范围。 |
| C08 | 点聊天气泡怎么跳到本站源码 | [构建脚本](../scripts/agent-source.ts)用 Shiki 分词，按唯一标记定位，生成 virtual:agent-source。[SourceGuide](../src/component/posts/react-for-vue/SourceGuide.tsx)把操作映射到代码上下文。 | 在 React 教程第六章点击停止按钮，切换练习源码和真实助手源码。 |
| C09 | 「动手写」里怎样编辑 App.tsx | [Editor](../src/component/posts/react-for-vue/play/Editor.tsx)用原生 textarea 和同步行号层。[useRunner](../src/component/posts/react-for-vue/play/useRunner.ts)支持手动运行、400 ms 防抖和过期结果丢弃。 | 输入两次，观察哪份代码进入预览。 |
| C10 | 浏览器怎么把 TSX 变成 JavaScript | [Web Worker](../src/component/posts/react-for-vue/play/compiler.worker.ts)里调用 [TypeScript transpileModule](../src/component/posts/react-for-vue/play/compile.ts)，提供语法诊断。完整项目类型检查留在构建流程。 | 故意少写一个括号，定位报错行，保留上一次成功的预览。 |
| C11 | 改完代码为何能立刻运行 | [Vite](../scripts/react-preview.ts)打包独立 React 和 React DOM。[预览](../src/component/posts/react-for-vue/play/Preview.tsx)每次成功后重建 sandbox iframe，通过 MessageChannel 返回日志和错误。 | 改一次计数逻辑，检查旧实例状态。展示 CSP 和隔离范围，提醒只运行可信代码。 |
| C12 | 练习和草稿怎样恢复 | [useProgress](../src/component/posts/react-for-vue/play/useProgress.ts)按难度分开存到 localStorage，恢复草稿时不自动执行。隐私模式或存储异常有单独处理。 | 切换入门版和深度版，再刷新，核对代码和光标。 |
| C13 | AI 回复里的代码为何也有复制按钮 | [StreamingMarkdown](../src/component/chat/StreamingMarkdown.tsx)用 react-markdown 把动态围栏映射到同一个 CodeBlock。浏览器不会重新运行 Shiki。 | 并排看一段正文代码和一段回复代码，圈出共用的工具栏和不同的上色路径。 |

## D　文章里的互动实验

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| D01 | 全景图、回放、直接阅读 | [LessonMap](../src/component/lab/LessonMap.tsx)用 Portal 和 dialog 放置入口与全景，[Playback](../src/component/lab/Playback.tsx)在手动定位、隐藏或切换模式时暂停。 | 播放到一半打开全景图，再回原处。 |
| D02 | 四篇 AI 教程怎样共用一套交互 | [PanoramaLesson](../src/component/panorama/PanoramaLesson.tsx)接收课程节点和实验配置，[FlowMap](../src/component/panorama/FlowMap.tsx)用 SVG 连线、Floating UI 定位提示。 | 点一个节点，让讲解、源码、实验和地址同步变化。 |
| D03 | 算法实验能倒放和单步执行 | [步骤控制](../src/component/posts/algorithm/usePlayer.ts)和[树遍历记录](../src/component/posts/algorithm/walkTrace.ts)分离，React 按当前位置显示数据。 | 同一棵树切换 DFS、BFS，比较访问顺序。 |
| D04 | React 博客里怎样运行真的 Vue | [Vue 实验](../src/component/posts/vue/mountExperiments.ts)用 Vue 3 createApp 挂进独立容器，离开时卸载。[Vite 插件](../vite.config.ts)用 vue/compiler-sfc 生成模板编译示例。 | 一侧看响应式更新，另一侧翻到编译器实际输出。 |
| D05 | 一次点击怎样被慢放 | [Vue 记录器](../src/component/posts/click/record.ts)采集写入值、DOM、nextTick 和 onUpdated，[回放参数](../src/component/posts/click/replay.ts)重建步骤。 | 对齐数据、DOM 和画面。最后一条轨道标为教学示意。 |
| D06 | 怎样把眼前的购物车变成树 | [Inspector](../src/component/posts/dom/Inspector.tsx)用 MutationObserver 追踪真实 DOM，ResizeObserver 测量选中元素，[路由参数](../src/component/posts/dom/route.ts)把状态带去遍历实验。 | 增加一罐汽水，观察文字节点和树同步更新。 |
| D07 | 浏览器渲染和事件循环怎么演示 | [布局实验](../src/component/posts/frontend/)实测几何与读写时间，[事件循环实验](../src/component/posts/event-loop/EventLoopPaint.tsx)对比微任务、连续计算和分批任务。 | 对照本机读数与示意的合成图层，明确哪些来自测量。 |
| D08 | 英语句子里的词为什么会移动 | [Sentence](../src/component/posts/english/Sentence.tsx)测量前后布局，用 Web Animations API 将相同词组移到新位置，离场副本不参与朗读。 | 删除一个词，边换行边看词组移动，再关掉动画。 |
| D09 | 设计模式怎么变成小店实验 | [小店组件](../src/component/posts/design-patterns/)用场景状态和可组合逻辑展示切换供货、计费、包装及通知。 | 调换缓存与日志的次序，看同一次查询会留下哪些记录。 |
| D10 | 网页里真能训练小模型吗 | [训练任务](../src/component/posts/ai/intuition/useTraining.ts)按需新建 Worker，[找票](../src/lib/lab/ticketTraining.ts)和[猫门网络](../src/lib/lab/catDoor.ts)在本机计算权重和成绩。 | 重放一次训练，换垫子再考试。把本地训练和云端千问分开标注。 |
| D11 | 注意力、微调和偏好实验怎样重算 | [注意力](../src/lib/lab/attention.ts)、[试账](../src/lib/lab/checkout.ts)和[偏好损失](../src/lib/lab/instruction.ts)使用固定小样本、训练快照与副本。 | 挡一条线或换一套示范，比较输出，标清是否重新训练。 |
| D12 | RAG 教程里的向量和重排哪里来 | [离线脚本](../scripts/rag-lab/models.mjs)用 Transformers.js 做向量与重排实验，[教程](../shared/ai/ragLab.ts)基于教学数据展示结果。 | 对照教程的混合检索和本站问答的章节检索。 |
| D13 | Agent 教程里的 MCP 工具真的在运行吗 | [实验脚本](../scripts/agent-lab/run-agent.mjs)用 MCP SDK 与 stdio 工具通信，[材料脚本](../scripts/agent-materials.mjs)整理公开记录，文章用 [agentLab](../shared/ai/agentLab.ts)回放。 | 拖动步骤限制，区分预先记录的响应、模拟检查点和主动发出的伴读问题。 |

## E　从原稿到网页

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| E01 | 目录里的 Index.mdx 如何变成网址 | [SidePages 构建入口](../scripts/build-site.mjs)扫描 pages，保留大写 Index 的目录语义，MDX 交给已有的 Vite 插件。 | 抽一张文件卡，翻到对应网址。 |
| E02 | 没有 JavaScript 能读到什么 | SidePages 用 static 模式生成 HTML，[createSite](../src/main.tsx)在 Node 侧用内存路由渲染当前页，浏览器端由 React 19 水合。 | 拔下模拟的 React 板，留下正文、代码和原生折叠控件。 |
| E03 | 文章与普通页面为什么加载不同 | [构建配置](../scripts/build-site.mjs)按发布状态选站点或阅读入口。[客户端路由](../src/main.tsx)以 import.meta.glob 和 React Router lazy 按需加载。 | 从首页跳到两篇文章，观察哪些模块能复用。 |
| E04 | 为什么脚本可以提前并行请求 | [后处理](../scripts/enrich-html.mjs)核对 SidePages 和 Vite 清单，补 modulepreload，覆盖共享入口、当前 MDX 和所需阅读布局。 | 分开标出预加载提示、静态依赖和浏览器实际下载。 |
| E05 | 刷新和站内跳转的标题、摘要谁更新 | [目录](../src/content/catalog.ts)提供 title、description、canonical 和 noindex，[Layout](../src/component/Layout.tsx)在导航后同步 head。 | 对照查看源代码、切换后的浏览器标题与规范网址。 |
| E06 | 旧文章地址为什么还能打开 | [兼容映射](../scripts/article-redirects.ts)与[构建后处理](../scripts/enrich-html.mjs)生成旧址跳转文档，保留章节迁移逻辑。 | 拿旧书签走一次跳转，比较最终章节。 |
| E07 | 页面慢、模块加载失败怎么办 | [共享布局](../src/component/Layout.tsx)延迟显示加载状态，[路由回退](../src/component/RouteFallback.tsx)区分客户端错误与未知路径。 | 用本地示意对比慢载入、路由错误和静态主机 404。 |
| E08 | 「本文如何生成」里那些字节数从哪来 | [编译观察器](../scripts/article-trace.ts)记录原稿、标题和模块，[产物分析](../scripts/lib/article-report.mjs)从最终 HTML 生成 article-trace.json。 | 钉住同一个标题，核对行号、静态锚点和当前元素大小。 |

## F　一次 AI 对话

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| F01 | 输入框会长高，中文选词时不会误发 | [useComposer](../src/component/chat/useComposer.ts)处理 textarea 尺寸、输入法组字和回车，[Visual Viewport](../src/lib/useKeyboardViewport.ts)适配软键盘。 | 对比选词、电脑回车和手机换行。 |
| F02 | 点发送时发出了什么 | [ChatWorkspace](../src/component/chat/ChatWorkspace.tsx)调用 @ai-sdk/react 的 useChat，[自定义传输](../src/lib/ai/client.ts)组织有界用户历史、引用和协议版本，用 Fetch POST 到 /api/chat。 | 用公开例子显示发送的字段，再标出未发送的学习进度和草稿。 |
| F03 | 千问在哪里接入 | Node 上的 [Hono 路由](../server/src/app.ts)选择处理分支。[AI SDK](../server/src/llm.ts)通过 @ai-sdk/openai-compatible 接百炼，[默认模型](../server/src/config.ts)为 qwen-plus，可由服务端配置。 | 在模型分支上点亮百炼，切到站内直达时绕开它。 |
| F04 | 模型怎么边生成边返回 | [streamText 与 toUIMessageStream](../server/src/llm.ts)把上游流整理成 AI SDK UI 消息事件，包含文字增量、工具步骤和结束信号等。 | 从一组教学事件中挑出真正增长正文的 text-delta。 |
| F05 | 回答通过什么协议传到浏览器 | [eventResponse](../server/src/stream.ts)将异步生成器接到 ReadableStream，用 createUIMessageStreamResponse 输出 text/event-stream，即 SSE。 | 把同一份事件拆成不同大小的字节块，观察消息仍能复原。 |
| F06 | 读到的字节如何变成气泡 | [PortfolioChatTransport](../src/lib/ai/client.ts)继承 DefaultChatTransport，以 TransformStream 观察读取和解析结果。SDK 解析消息，useChat 更新 parts，React 渲染对应内容。 | 并排看读取次数、非空文字增量和正文提交次数。它们与 token、网络包、屏幕绘制都不能直接画等号。 |
| F07 | Markdown 没加载完为什么也能看到字 | [ChatWorkspace](../src/component/chat/ChatWorkspace.tsx)通过 Suspense 先显示 PlainReply，再由 [react-markdown](../src/component/chat/StreamingMarkdown.tsx)处理 GFM、数学公式和代码。跳过原始 HTML。 | 对照首段纯文字与完成后的格式、引用和代码工具栏。 |
| F08 | 停止、断流、重试如何区分 | [前端传输](../src/lib/ai/client.ts)检查 finish 事件，[服务端](../server/src/stream.ts)用 AbortController 和 AbortSignal.any 传播取消并清理资源。 | 同一条示例分别点停止、模拟中断、正常完成。观察已收到的文本与重试按钮。 |
| F09 | 长回复时为什么可以往上读 | [useChatFollow](../src/lib/ai/useChatFollow.ts)结合最近一次提问边界、ResizeObserver 和滚动意图控制跟随。 | 流式期间上滑，待新文字到达后点「回到最新」。 |
| F10 | 刷新、临时对话和撤销如何协作 | [会话存储](../src/lib/ai/chatSession.ts)用 sessionStorage，[隐私开关](../src/lib/ai/chatPrivacy.ts)控制保存，[撤销](../src/lib/ai/useChatUndo.ts)保留短时内存快照。 | 对比刷新和撤销。撤销恢复原消息，不重新发送。 |
| F11 | 回复回放怎样记录真实过程 | 服务端通过同一条 SSE 发临时 [data-chatTrace](../server/src/stream.ts)，[浏览器](../src/lib/ai/chatTrace.ts)记录采样，[ReplyJourney](../src/component/explore/ReplyJourney.tsx)按时间回放。 | 打开公开的站内直达实录，再观察自己主动提交的一次回复。 |
| F12 | 推荐卡和工具调用怎么出现 | [工具跟踪](../src/lib/ai/toolTrace.ts)按调用 ID 配对输入、结果和错误，[ToolCard](../src/component/chat/ToolCard.tsx)用受控组件显示。 | 对比站点直接附上的卡片和模型请求工具后返回的卡片。 |
| F13 | 流式教程里的手写解析器和本站有什么关系 | [流式对话实验](../shared/ai/streamLab.ts)用固定 data 事件演示字节切分和缓冲，[AI SDK 教程](../shared/ai/sdkLab.ts)提供对照。本站聊天由 SDK 解析响应流。 | 把一个汉字切在两个读取块之间，看解码、事件派发与气泡何时更新。 |

## G　阿橘怎样读博客

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| G01 | 哪些问题可以完全不用模型 | [direct](../server/src/direct.ts)识别明确查找、问候和部分导航意图，站内直达复用消息流。解释类问题可以进入模型分支。 | 并排走「有哪些闭包文章」和「两个点赞按钮为什么一起变」。 |
| G02 | 同一篇文章怎么进知识库 | [export-knowledge](../scripts/export-knowledge.mjs)通过 [parse5 提取逻辑](../scripts/lib/knowledge.mjs)从已发布 HTML 按章节取文本，过滤操作控件，再分片、版本化。 | 沿同一标题看 MDX、HTML 和检索摘录，隐藏复制按钮和实验状态。 |
| G03 | 用中文问代码怎么找段落 | [检索器](../server/src/retrieval.ts)结合 Intl.Segmenter、技术标识符、倒排索引与 BM25，部分查询走[关键词匹配](../server/src/knowledge.ts)。 | 换三个相近的点赞问题，比较命中章节与支持句。 |
| G04 | 追问「第二篇呢」靠什么 | [chatReference](../server/src/chatReference.ts)按原列表顺序、手选章节和上一轮来源解析指代。旧版本或歧义会触发澄清。 | 更改候选顺序，对比新搜索和沿用列表的结果。 |
| G05 | 引用为什么能点回原文 | [阅读索引](../src/lib/ai/readingIndex.ts)给出版本和可用锚点，[Markdown 引用处理](../src/component/chat/StreamingMarkdown.tsx)在回复结束后核对来源与邻近词。 | 试一个越界引用和一条有效引用，说明词面匹配不能证明回答正确。 |
| G06 | 文章导读、摘要和脑图怎么产生 | [生成逻辑](../server/src/llm.ts)产生受约束的结构化结果，[Mindmap](../src/component/ai/Mindmap.tsx)用校验后的章节树绘图，[缓存](../server/src/insightCache.ts)合并相同的生成请求。 | 展开脑图，追一个节点到原文章节。再看同一篇导读如何复用。 |
| G07 | 问这行代码时，阿橘能看到多少 | [LessonTutor](../src/component/panorama/LessonTutor.tsx)传递课程、步骤和问题，[服务端](../server/src/lessonSource.ts)按登记范围读取教学文本。React 教程的 [AskLine](../src/component/posts/react-for-vue/AskLine.tsx)另走单轮追问。 | 分开显示两种请求的字段，明确未上传整份练习和聊天草稿。 |
| G08 | 四篇全景教程怎么续问 | [浏览器记录](../src/lib/ai/lessonSession.ts)按课程保存，服务端[核对签名并选择历史](../server/src/lessonMemory.ts)，限制放入本轮的上下文。 | 看同章、换章和课程版本变化时哪些历史仍能被带上。 |
| G09 | 学习路线和书签会发给模型吗 | [本地规划](../src/lib/ai/learning.ts)读取[关联关系](../shared/ai/study.ts)，[学习进度](../src/lib/ai/useStudy.ts)用 localStorage 和跨标签页同步。 | 打开学习路线、标为完成、换标签页，区分本地记录和主动追问。 |
| G10 | 阿橘如何知道本站有哪些功能 | [站点目录](../shared/explore/site.ts)登记公开说明、关联项与操作目标，[SiteCard](../src/component/chat/SiteCard.tsx)根据已知主题落到实际界面。 | 问「这个网站怎么做的」，展开文件和关联实验，核对跳转目标。 |
| G11 | 模型没开、超时或额度不足怎么办 | [入口逻辑](../server/src/app.ts)区分生成前失败和已经输出部分文本，[回退](../server/src/fallback.ts)提供站内摘录或作者提示。 | 从同一份证据切到只读原文，显示什么时候需要手动重试。 |
| G12 | 题目下的「AI 点拨」知道我选了哪项吗 | [练习组件](../src/component/posts/event-loop/EventLoopHelp.tsx)按需载入表单，题目和选项来自[共享数据](../shared/ai/eventLoopLesson.ts)，提交时由 [API](../server/src/app.ts)校验练习和尝试。 | 从一道题看打开面板、发起点拨、额度不足时的本地提示，再跳到 I01 看拆分依赖的理由。 |

## H　拆开看看

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| H01 | 面板如何跨页面保留 | [Layout](../src/component/Layout.tsx)持有请求，[ExploreHost](../src/component/explore/ExploreHost.tsx)按需加载后经 React Portal 挂载，独立错误边界保护主页面。 | 一边切页一边观察面板，检查退出后的焦点。 |
| H02 | 编号怎样找到屏幕上的真实组件 | [实例注册](../src/lib/explore/targets.ts)与 useSyncExternalStore 连接，[覆盖层](../src/component/explore/ExploreOverlay.tsx)跟踪元素位置和尺寸。 | 滚动或切换图谱视图，观察目标消失和重新注册。 |
| H03 | 实验为何不会修改原来的猫 | [实验执行器](../src/lib/explore/experiment.ts)用独立参数、版本和撤销记录，[适配器](../src/component/explore/ExperimentView.ts)复用实际计算模块。 | 同时摆出原版与调整版，连续拖动一次再撤销。 |
| H04 | 源码面板从哪拿到实际函数 | [Vite 显式 ?raw 导入](../src/component/explore/ExperimentView.ts)把允许展示的模块作为文本按需加载。 | 对照实际计算函数和操作读数，区分原件、实验副本与源码。 |
| H05 | 助手怎样解释刚才的操作 | [上下文契约](../shared/explore/context.ts)与[计算逻辑](../shared/explore/facts.ts)按有限参数重算结果。模型提议经[提案校验](../shared/explore/proposal.ts)和用户确认后才应用。 | 让阿橘提议调整转头幅度，先取消，再确认，再撤销。 |
| H06 | 导览怎样按步骤带人逛站 | [路线定义](../shared/explore/guide.ts)、[任务记录](../src/lib/explore/guideTask.ts)和[导览组件](../src/component/explore/Guide.tsx)组织预设、预览、步骤与返回位置。 | 上移一个步骤，再从中途继续。 |
| H07 | 分享实验为什么能复现刚才那一步 | [分享协议](../src/lib/explore/share.ts)用 Zod 校验版本、目标和参数，编码到 URL hash。不同实验有各自的可分享字段。 | 把分享地址展开成字段，标出被排除的聊天、草稿和现场数据。 |

## I　性能、服务与发布

| 编号 | 读者看到的功能 | 实现与源码 | 可以怎样展示 |
| --- | --- | --- | --- |
| I01 | AssetTally 帮忙找到了什么 | [Vite 接入](../vite.config.ts)在 SidePages 模式只分析依赖，[实测记录](./assettally.md)说明如何定位并拆开多余校验依赖。 | 比较原版、只接插件和拆分后的《简明JavaScript》。标明哪组只比对了产物。 |
| I02 | 性能预算和真实下载量差多少 | [共享依赖分析](../scripts/lib/startup.mjs)沿 manifest 计算交集，[检查脚本](../scripts/check-performance.mjs)分别约束共享入口、页面 chunk 和知识分片。 | 把 gzip 预算、响应体字节和 FCP 放在三把不同的尺子上。 |
| I03 | 前后端怎样认出同一种消息 | [共享契约](../shared/ai/contracts.ts)用 TypeScript 和 Zod 定义消息、版本与运行时校验，[Hono](../server/src/app.ts)处理路由与错误。 | 用缺失字段的本地样本展示卡片为什么被拒绝。 |
| I04 | 大量请求和重复提交怎么处理 | [来源检查](../server/src/origins.ts)、[服务入口](../server/src/app.ts)和[预算模块](../server/src/budget.ts)处理来源、会话、速率、并发和幂等。 | 用两张相同请求卡展示“重复”“排满”“可继续”三种结果。 |
| I05 | 千问每次调用怎么控制费用 | [Node SQLite 账本](../server/src/budget.ts)按模型步骤预留额度，收到用量后结算，[汇总脚本](../server/src/usage.ts)核对用量。 | 用虚构金额演示一次对话里的两次模型调用，不展示真实账本。 |
| I06 | 本地工作台如何感知 Codex | [Codex Hooks 脚本](../scripts/codex-presence.mjs)写本机标记，[开发 API](../server/src/codexPresence.ts)按条件读取。仅供本机开发。 | 用固定示意展示状态开关，不在公开页读取作者设备状态。 |
| I07 | 文章更新时怎样发现坏链接或错误引用 | [内容校验](../scripts/check-content.mjs)、[知识校验](../scripts/check-knowledge.mjs)、[检索回归](../scripts/evaluate-retrieval.mjs)分别检查静态页面、章节与支持句。 | 在副本里改掉一个锚点，显示三类校验分别会管什么。 |
| I08 | 发布前谁真的点过页面 | [项目脚本](../package.json)串起 ESLint、TypeScript、node:test、构建和预算。[Playwright](../playwright.config.ts)运行桌面与模拟手机，测试 API 注入[模型替身](../server/tests/preview.mjs)。 | 展示一项交互断言和失败时可用的截图、trace。标明模拟设备和模型。 |
| I09 | 静态站和 API 如何成对发布 | [GitHub Actions](../.github/workflows/check.yml)按提交打包 dist 与 build/api，[stage-api](../scripts/stage-api.mjs)整理 API 的依赖、资料和知识快照。 | 同一个提交拆成两份产物，分别标出部署位置和版本。 |
| I10 | 更新 API 时如何避免引用旧文章 | [ECS 发布方案](./ecs-deploy.md)和[拉取脚本](../scripts/deploy-jayzou-from-github.mjs)描述定时获取产物、知识版本核对、健康检查与回滚。 | 用历史版本示意“等待静态站”“可以切换”“健康检查失败”。不显示线上实时状态。 |
| I11 | 为什么服务端明明在发，前端却可能一次收到 | [消息流响应头](../server/src/stream.ts)请求禁用代理缓冲与缓存，[发布说明](../README.md)要求单独验收网关流式转发和断开行为。 | 在示意里打开代理缓冲，比较首段到达时刻。线上效果以实际链路测量为准。 |

## 内容维护原则

- 读者从功能进入，也能反查技术。搜 Shiki 应同时找到正文高亮、算法跟行、全景选行、真实源码定位和动态回复差异。搜 SSE 应先到真实聊天，再看到回放和教学解析器。把常见中文叫法列入检索别名。
- 一个条目可以有多个来源。每段证据旁写清「当前实现」「本地实验」「公开实录」「教学示意」「历史实测」或「开发工具」。同一个功能里也可能同时出现现场读数和教学推演。
- 明确列出能复核的文件和页面位置。源码文件未公开、尚未随当前版本发布，或链接无法核验时，展示仓库相对路径和短摘录即可。切勿依据访客输入读文件。
- 全站技术索引服务于查找。默认只展开正在看的问题；其他内容保留标题，提供按位置浏览和直接阅读。页面首次加载不取教程编译器、模型、完整源码或知识分片。
