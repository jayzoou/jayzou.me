# Jay Zou

个人网站 [jayzou.me](https://jayzou.me)，用于发布前端、算法、英语等学习笔记和交互演示。文章使用 MDX，通过 React 与 `vite-react-static` 生成静态 HTML。

## 环境与启动

- Node.js：22.22.2，记录在 `.nvmrc`；支持同一主版本内不低于该版本的更新。
- npm：10.9.7 为验证基线，支持不低于该版本的 npm 10；统一使用 npm 与 `package-lock.json`。
- `.npmrc` 保持 lockfile v2；安装前置脚本与 `check:env` 检查项目环境。
- ml5 元数据声明 yarn/Node 20，因此不全局启用 `engine-strict`。安装时可能出现其 engine/peer dependency 警告，本站使用其浏览器 API。
- 首页采用居中欢迎页与底部输入框的对话布局，支持输入框自动增高、Enter 发送、Shift + Enter 换行、停止生成和回到最新消息。草稿、最近的对话和 Demo 编辑在当前标签页恢复，刷新时未完成的回复可以重试。
- 欢迎页可以直接浏览文章。新对话开始后有 8 秒可以撤销；开始写新问题后会收起撤销入口。
- 欢迎页的技能预览展开到技能层，每个方向显示前三项，更多入口可打开 `/skills/` 对应分支。完整图谱默认展示所有技能，支持平移、缩放和列表浏览，博客专题链接来自统一目录。
- 首页数字助手调用本仓库的 Hono SSE 接口。默认使用离线 Mock，Vite 将 `/api` 代理到 `http://127.0.0.1:8787`。前端和服务端配置示例分别位于 `.env.example` 和 `server/.env.example`。
- 原图片分类组件、模型适配器和资源保留在源码中，首页不再导入或展示。

```sh
nvm install
nvm use
npm ci
npm run dev
```

未使用 nvm 时，安装上述版本后从 `npm ci` 开始。开发端口首选 5000，占用时 Vite 自动选择可用端口（例如 5002），以终端打印的 Local 地址为准。当前监听 `0.0.0.0`，HMR 跟随实际端口，保留 Replit 兼容性；Host 头仅允许 localhost 与 Replit 域名，避免任意主机名访问开发服务器。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run check:env` | 检查 Node/npm 版本 |
| `npm run dev` | 启动 Vite 和 API。缺少快照时先构建一次知识库 |
| `npm run dev:site` / `npm run dev:api` | 单独启动前端或 API |
| `npm run lint` | 检查代码，warning 也使检查失败 |
| `npm run typecheck` | 检查源码、构建/测试配置与浏览器测试 |
| `npm run test:checks` | 验证内容目录、标题 ID 与内容校验器 |
| `npm run build` | 生成静态站点、知识快照和独立 API 发布包 |
| `npm run build:knowledge` | 重新生成静态站点与知识快照 |
| `npm run start:api` | 在仓库根目录启动构建后的 API |
| `npm run check:content` | 检查目录、HTML、链接、资源、锚点与元数据 |
| `npm run check:performance` | 检查共享 JS/CSS 与单页 gzip 预算 |
| `npm run test:e2e` | 对已构建的站点运行桌面/手机冒烟 |
| `npm run test:e2e:report` | 查看最近的 Playwright HTML 报告 |
| `npm run test:api` | 运行 API、SSE、模型替身和真实 HTTP 适配器测试 |
| `npm run test:live` | 对已构建 API 运行真实百炼冒烟，会消耗额度 |
| `npm run test:grammar` | 手动回归 E1–E22 作者提示，添加 `-- --live` 抽测真实百炼 |
| `npm run check` | 环境 → lint → 类型 → 校验器和 API 测试 → 构建 → 内容 → 性能 → 冒烟 |
| `npm run preview` | 在端口 5000 预览 `dist/` |

首次运行冒烟需 `npx playwright install chromium`；Linux CI 使用 `npx playwright install --with-deps chromium`。本机已有 Chrome 时可用 `PLAYWRIGHT_CHANNEL=chrome npm run check`，无需另行下载 Chromium。

测试自动管理 `127.0.0.1:4173` 的生产预览和 `127.0.0.1:18787` 的 Mock API。本地浏览器检查使用相对 API 路径，构建时保持 `VITE_API_BASE_URL` 为空。单独运行内容、性能或浏览器检查前先执行 `npm run build`。`build` 不执行类型检查；MDX 的编译与内容校验也不能替代正文类型检查。

## 技术栈与目录

React 19、TypeScript strict、Vite 6、React Router 7、MDX、UnoCSS。文章支持 GFM、KaTeX、Mermaid 和编译期 Shiki 高亮；AI 交互使用 Vercel AI SDK、Zod 与 react-markdown，代码 Demo 按需加载 Sandpack。浏览器构建目标为 ES2022。React 与 React DOM 统一固定为 19.1.2，以满足 AI SDK React 适配器的 peer 要求，避免版本不匹配；Shiki 版本保持不变。

```text
pages/                     MDX 正文与文章资源，路径决定 URL
src/content/catalog.ts     分类、文章顺序、发布状态与页面元数据
src/main.tsx               按环境加载页面并启动路由/静态生成
src/component/             布局、通用分类列表与交互组件
src/component/Things/      交互演示
src/lib/                   共享逻辑、路由映射与派生导航
src/styles/                tokens、基础、布局、正文与代码块样式
src/types/                 必要的第三方和虚拟模块类型
scripts/                   标题插件、静态元数据、内容与性能校验
src/component/chat/        首页对话、工具卡片和模拟联系表单
src/component/ai/          文章导读与受控脑图
src/component/artifact/    按需加载的代码面板与 Sandpack
src/lib/ai/                浏览器 API 客户端
shared/ai/                 前端与 API 共用的 v1 契约
server/src/                Hono API、SSE、Mock 和百炼适配
server/data/               API 默认公开简介
server/tests/              API 测试与虚构简历夹具
vite.config.ts             页面模块策略、MDX 编译、服务与构建配置
tests/e2e/                 浏览器冒烟与图片模型替身
.github/workflows/check.yml  PR、main 推送与手动触发的 CI
docs/architecture.md       架构、维护入口及性能约束
AGENTS.md                  AI 开发约束与交付要求
dist/                      静态站点产物
build/api/                 Node 发布包及知识快照
```

服务端 eager 导入页面生成 HTML；浏览器先加载当前页面再 hydration，其余文章按导航加载。高亮和标题 ID 在编译期生成，浏览器仅负责复制与目录交互。详细流程见 [架构说明](./docs/architecture.md)。

## 新增或修改内容

- `pages/Index.mdx` 对应 `/`；分类 `Index.mdx` 对应目录 URL；普通文章保留现有 URL，静态主机可将其重定向到末尾带 `/` 的目录。
- 新增文章时，在 `src/content/catalog.ts` 对应分类添加 path、title、description 和 status。列表、导航、目录判断与页面信息自动读取目录，不再单独维护分类数组。
- `published` 必须有非空 MDX；`planned` 保留待写选题，不创建正文或链接；`reserved` 仅保留已有空白 URL，需注明原因且标记 noindex。
- 新增分类时，登记目录并创建使用通用 `CategoryPage` 的 `Index.mdx`。完整示例见架构说明。
- 图片放在所属分类的 `assets/` 中，用相对路径引用。代码块注明语言，数学公式使用现有 MDX 语法。
- 文章文件、目录状态不一致或遗漏元数据会导致校验失败。重命名文章必须检查所有引用。

## 验证范围与边界

内容检查覆盖目录/源文件一致性、重复路由、每个 MDX 的产物、非空正文、重复 ID、内部链接、本地资源、静态锚点、文章入口，以及 title/description/canonical/robots。资源导入与 MDX 语法由构建校验。不访问外站；CSS 内资源与客户端动态生成的链接不在 HTML 校验范围内。

执行上下文与事件循环的历史空白副本在统一目录中标记为 `reserved`，并注明保留 URL 的原因。`scripts/content-policy.mjs` 只是派生导出。写入正文后需要改为 published。

性能检查计算共享入口及静态依赖的 gzip 字节，预算为 JS 150 KiB、CSS 20 KiB、单个 MDX chunk 250 KiB。当前页面的按需 chunk 不计入共享入口，因此该数字不等同于首屏总传输量或加载耗时。模型、Mermaid 和大型文章仍可能触发大 chunk 提示，其成本由使用时承担。

AI 知识快照完整正文首次实测为 139.5 KiB gzip，初始预算 160 KiB gzip；2026-12-09 因系列第三、四篇入快照（实测 164 KiB）上调至 175 KiB gzip，继续增长前应拆分导出；该快照只用于后端导入，不增加浏览器首屏传输，原有共享 JS/CSS 与单页预算保持不变。内容检查同时核对其文章集合、元数据、内容版本和章节引用。沙盒按需 chunk 及外部编译资源需另外测量，不能用共享入口预算代替。

浏览器测试覆盖导航、深层 URL 刷新、静态高亮与复制、目录、公式、Mermaid、手机布局及按需资源加载，并检查简历卡片、恢复/新对话、文章来源、模拟联系、导读和 Demo 面板。常规界面场景使用接口替身，集成场景经 Vite 生产预览连接本仓库编译出的 Mock API。`E2E_REAL_API=1` 也会让普通场景使用本地 API。原图片识别不再有首页交互入口，未验证真实推理。截图/trace 位于 `test-results/`，HTML 报告位于 `playwright-report/`，均不提交。

## 前后端联调

`npm run dev` 会启动前端和 API。发布文章或调整正文后，运行 `npm run build:knowledge` 并重启 API，即可让检索和导读读取新快照。平时修改前端组件和 API 代码时，两边各自监听源码变化。改动 API 的 `PORT` 后，须同步调整前端 `AI_PROXY_TARGET`。生产构建本地联调使用 `npm run build`，再分别运行 `npm run start:api` 和 `npm run preview`。

服务端可从 `server/.env` 读取配置。开启百炼时设置 `AI_MODE=live` 和 `BAILIAN_API_KEY`，默认模型为 `qwen-plus`。服务缺少密钥时会启动失败。真实模型检查使用 `npm run build && npm run test:live`，CI 使用 Mock。公开简介默认读取 `server/data/profile.json`，可通过 `PROFILE_FILE` 指定包含可公开信息的 JSON。Demo 使用预设源码，联系表单仅模拟提交。

语法剧场的手动回归使用 24 份虚构样例，覆盖 E1–E22，包括 E2 同答案不同理由的对照和 E22 的两条路线。先执行 `npm run build`，再选一种运行方式。

```sh
npm run test:grammar
npm run test:grammar -- --live
npm run test:grammar -- --live --episodes=2,6,22
```

默认用替身模拟上游 503 和多条提示，核对是否返回该题的作者提示。只有加 `--live` 才会使用百炼额度，从 `.env`、`server/.env` 或进程环境读取配置。真实回归还会检查模型收到的答案、理由和已发布练习章节，验证回复格式并筛查常见的答案片段。按照输出的 `review` 人工核对追问是否针对理由和自查标准，以及是否变相给出答案。自动检查失败时退出码为非零。

开发模式允许精确的本机回环来源使用任意端口。生产和测试仅允许 `ALLOWED_ORIGINS` 列出的来源。请求排查可使用 `X-Request-Id` 和 SSE Content-Type。Sandpack 运行依赖外部编译资源，用户点击运行时才加载。

## 生产部署

1. **构建同一个提交。** 运行 `npm ci` 和 `npm run check`。GitHub Actions 会在通过检查的分支推送或手动运行后按提交 SHA 上传两个压缩包。CI 的浏览器联调使用默认同源 API 路径。首次沿用独立 API 地址时，在同一提交上使用 `VITE_API_BASE_URL=https://你的API域名 npm run build`，再验收这对实际发布产物；该地址会写入前端构建结果。
2. **静态托管发布 `dist/`。** 主机应支持目录 `index.html` 和无末尾斜杠 URL 跳转。Node 托管发布同次构建的 `build/api/`，解包后在包根运行 `npm ci --omit=dev` 和 `npm start`。发布包里的锁文件从根锁文件派生，只安装 API 运行依赖。设置 `NODE_ENV=production`、实际站点的 `ALLOWED_ORIGINS`，并按托管环境配置 `HOST` 和 `PORT`。从 `GET /health` 检查模式、协议、知识版本和文章数。运行密钥只通过 Node 托管环境注入。
3. **验证后切流。** 先以 Mock 验证候选站点、API、文章锚点和停止生成。公开启用 live 前，为聊天和导读设置网关请求频率与模型费用上限。初次上线沿用旧 API 地址。若两个托管需分别切换，先发布静态站点，再切换 API 并立即抽查新增文章。
4. **单独上线同源代理。** 若生产网关支持流式转发，将 `jayzou.me/api/*` 转到 Node API。保留原始来源，关闭 SSE 缓冲和缓存，确保超时适配模型时限。公网实测首段、完成和客户端断开后，再使用默认相对 API 路径构建前端。两个部署单元按同一个提交保留上一版，回滚时知识快照随 API 恢复。

真实百炼、生产网关的 SSE 行为、外部 Sandpack 编译和 Chromium 以外的浏览器须按实际部署环境另行验收。

## License

[MIT](./LICENSE)
