# 架构与维护入口

## 内容只有一份目录

`src/content/catalog.ts` 是分类、文章标题/摘要、显示顺序和发布状态的唯一来源。分类列表、栏目导航、文章页目录判断、静态 HTML 的 title/description/canonical、客户端导航后的页面信息，以及内容校验都读取它。正文仍在 `pages/`，文件路径仍决定 URL。

- `published`：必须有非空 MDX，生成可点击的列表项。
- `planned`：保留待写选题，显示“待发布”，没有 MDX 文件、链接或生成页面。
- `reserved`：用于已有空白 URL 的兼容保留，必须有原因；不在列表出现，静态页面标记 noindex。已有占位包括执行上下文和事件循环的空白副本。

新增文章只需添加 MDX 和相应分类的目录项。例如：

```ts
{ path: '/posts/js_core/new-topic', title: '新主题', description: '文章摘要', status: 'published' }
```

新增分类时，在目录中添加分类和文章，并创建 `Index.mdx`：导入通用 `CategoryPage`，传入该分类的 `id`。一级栏目和二级分类读取目录，文章按已发布、待发布分组，各组沿用目录顺序。`navigation: false` 的分类不会出现在分类导航中。语法与英文阅读是并列分类，英文阅读沿用 `/posts/english/`。

`check:content` 会检查元数据遗漏、状态/源文件矛盾、重复路径、分类首页缺失及静态 head 与目录不一致。`scripts/content-policy.mjs` 只是目录中 reserved 项的兼容导出，不单独维护例外。

## MDX、路由与静态生成

1. `vite.config.ts` 的 `virtual:pages` 插件在服务端输出 eager glob，在浏览器输出 lazy glob，两者使用同一组 `pages/**/*.mdx`。
2. `src/main.tsx` 在服务端同步创建完整路由，供 `vite-react-static` 逐页生成 HTML。
3. 浏览器先加载当前 URL 的页面模块，再启动 hydration；其他正文由 React Router 的 `lazy` 在导航时加载。
4. 浏览器入口先完成模块求值，再异步导入当前页面。不要改成对页面导入使用顶层 await：动态页面可能引用共享入口导出，形成无法完成求值的循环依赖。
5. `scripts/enrich-html.mjs` 仅补充静态 head，不修改 React 正文。

保留服务端/浏览器导入策略的分离，避免把 eager glob 放回浏览器。SPA 导航使用 React Router 的滚动恢复，新页面从页首或目标锚点打开，浏览器返回恢复原历史位置；客户端路由切换后正文以短淡入过渡（遵循减少动画偏好）。浏览器路由树末尾有仅客户端的 `*` 兜底页，根路由带 errorElement；静态主机对未知 URL 仍返回自己的 404。当前浏览器构建目标为 ES2022。静态部署仍需支持目录 index.html 和无末尾斜杠 URL 的跳转，本地 preview 已模拟该行为。

分类列表在 hydration 后从 URL 的 `q` 参数读取筛选词，并用目录中的标题与摘要筛选已发布文章。从列表打开文章时，路由历史记录关联原分类、筛选条件与文章项，页内返回链接据此恢复筛选并定位原条目。直接访问文章时返回分类首页。按需路由切换超过 200 ms 才显示等待提示。

## 代码块只有一条渲染路径

MDX 在构建/开发编译时运行 `@shikijs/rehype`，输出带 token 颜色的 HTML/React 节点。未知语言回退纯文本，未标语言的代码块和行内代码保持原样。Shiki 与插件精确使用 3.21.0，均为开发依赖；浏览器不加载高亮器、语言包、主题包或高亮 WASM。

MDX 编译通过 `providerImportSource` 使用 `MDXProvider`。其 `pre` 映射是 `CodeBlock`，仅渲染高亮节点和复制按钮。复制保留代码缩进，仅去掉 fenced code 自带的最后一个换行。Markdown 表格和正文显式写出的 JSX 表格共用 `ArticleTable`，宽表可键盘横向滚动，边缘提示跟随实际位置。

`rehype-headings.ts` 在编译时生成稳定的标题 ID，保留显式 ID 并避开冲突。已发布文章的阅读工具紧跟一级标题。没有一级标题的旧文章使用目录中的文章标题。《动词时态》删除可见的旧元数据标题后，保留其锚点别名，并在目录中记录原首个正文标题的序号偏移。目录在页面挂载后读取二、三级标题一次，通过动画帧合并滚动更新；同一监听驱动顶部阅读进度条（直接写 DOM，不触发重渲染）与滚过 1.5 屏后出现的返回顶部按钮。二、三级标题悬停显示锚点复制按钮，按钮文案在 CSS 中生成，标题 textContent 保持干净。文章中的 Mermaid 按需加载，AI 导读的脑图在展开后渲染，两者共用 `useMermaid`。

## 样式职责

`src/styles/index.css` 是唯一全局样式入口；UnoCSS 保留用于 MDX 中的局部工具类。

| 文件 | 职责 |
| --- | --- |
| `tokens.css` | 颜色、字体、间距、圆角、页面宽度、按压动效参数 |
| `base.css` | 基础元素、焦点、无障碍辅助类、减少动画偏好 |
| `layout.css` | 页头、分类导航、内容容器、目录、列表和图片演示 |
| `prose.css` | 正文、表格、公式和内容组件 |
| `code.css` | 代码块滚动、复制按钮及触屏状态 |

响应式断点只在相应职责文件中维护。文章在 1024px 及以下使用随阅读滚动可见的折叠目录，更宽时展示桌面侧栏。640px 及以下使用手机排版。按压反馈由 tokens 的 `--press-scale*`/`--motion-press`/`--motion-release` 驱动：按钮与卡片缩放按压并叠加状态色；文字导航链接缩放并变品牌色、无背景，导航加载中以降透明表示 pending；整宽文章行与下拉菜单项仅状态色。减少动画偏好下缩放变量归一，只保留色彩反馈。不要重新引入重复的 App/index CSS、全局工具类覆盖或第二套代码块样式。

## 性能约束与验证

`check:performance` 读取 Vite manifest，计算共享入口及其静态依赖的 gzip 字节；当前页面是额外按需加载的资源，不计入共享入口数字。预算为共享 JS 150 KiB gzip、共享 CSS 20 KiB gzip、单个 MDX 页面 chunk 250 KiB gzip。预算不能通过调整警告阈值替代优化；如确需修改，需说明实际用户影响。

知识导出初始实测为 139.5 KiB gzip，单独限制为 160 KiB gzip（约 15% 增长空间），用于约束同步与服务端加载成本，不能解释为首页资源。浏览器不下载这份正文快照；Sandpack 与外部 bundler 的加载也独立于原共享入口预算。原共享 JS/CSS 与单页预算不变。

首页不再导入图片分类组件；其代码、资源与 ml5 依赖保留供后续使用。Mermaid 的大依赖只在相关文章或用户打开 AI 脑图后使用。

`npm run check` 包含类型、校验器测试、构建、内容/静态元数据校验、性能预算和浏览器冒烟。浏览器测试验证静态高亮、单页模块加载、不加载无关重依赖、复制、目录、AI 交互及桌面/手机排版。默认接口替身与真实后端联调分别运行，不将 Mock 视作真实模型验收。

## API、共享契约和内容快照

静态生成与 Hono API 共享根 npm 项目。静态站点输出到 `dist/`，API 用独立的 NodeNext 配置编译到 `build/api/`。API 包包含从根锁文件离线派生的运行依赖、启动入口、默认公开简介和知识快照。两个产物按同一提交发布。Vite 开发和预览将 `/api` 转给 Node，浏览器使用相对 URL，分域部署也可通过 `VITE_API_BASE_URL` 配置。生产与测试按精确来源白名单校验，开发模式另允许回环来源。浏览器构建只导入共享契约，模型配置和密钥由 Node 读取。

构建在静态生成和补充 head 后运行 `export-knowledge.mjs`。导出端从 catalog 选择 published 文章，再从静态 HTML 的 main 提取正文和 h1–h3 锚点，排除 AI 导读、导航、复制控件与图表源码。内容哈希生成版本，快照通过 Zod 校验后原子替换在 `build/api/server/data/knowledge.json`。生产启动要求快照存在，`/health` 返回版本与文章数。开发正文变化后运行 `npm run build:knowledge`，然后重启 API。

`shared/ai/contracts.ts` 是 v1 的 DTO、Zod Schema、消息类型和版本的来源。SSE 使用 AI SDK UI Message Stream，客户端把校验后的 parts 映射到固定工具组件；ToolCard 用按工具名注册的渲染表，新增工具只需添加渲染器与契约 Schema。首页在当前标签页保存草稿、待完成问题和最近的完整对话轮次，流式期间存储写入经 400ms 防抖并在页面隐藏/卸载时落盘；会话恢复与持久化、滚动跟随、撤销计时分别由 `useChatSession`、`useChatFollow`、`useChatUndo` 承担。未收到结束事件的流标记为中断，重试成功后才替换原回复。请求只传输有界的文本历史和上一组来源的路径与锚点，由 API 从已发布快照解析。停止和页面离开会取消请求，服务端将取消传给模型上游并清理并发槽位。

API 默认运行离线 Mock，也支持百炼真实模型。真实简历、文章和导读结果标记为 simulated=false。Demo 和联系表单始终模拟。虚构简历位于服务端测试夹具，运行默认值使用公开简介。公开 live 部署需要网关访问频率限制和模型费用额度，进程内并发上限用于保护单个实例。

文章静态正文保持现有 MDX 渲染。正文图片指定固有尺寸，首图保持 eager，其余图片（含 ArticleImage）默认 `loading="lazy" decoding="async"`；流程图为按需渲染预留空间，两者可在独立对话框中放大，预览支持按钮、滚轮与双击缩放。AI 导读按需加载，关闭时取消未完成请求，同次文章阅读内复用已完成的结果。动态回复使用 react-markdown 的 AST 渲染，不启用原始 HTML 或客户端高亮器；回复中的站内链接走 SPA 导航，外链新标签打开。脑图从校验后的章节树构造，使用独立容器和 strict 安全级别。代码面板先展示预设源码，点击运行后才加载 Sandpack；外部 bundler 的网络成本独立于本地 JS 预算。
