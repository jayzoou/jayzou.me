import { parts, type Part } from './inventory.ts'

export const scenes = {
  home: { title: '首页', label: '工作台', start: 'cat', href: '/', link: '去首页' },
  catalog: { title: '文章索引', label: '找文章', start: 'filters', href: '/posts/', link: '浏览全部文章' },
  connections: { title: '技能与项目', label: '技能与项目', start: 'curves', href: '/skills/?skill=browser', link: '打开技能图谱' },
  read: { title: '读文章', label: '正文与代码', start: 'highlight', href: '/posts/js_core/?mode=read#heading-9', link: '读完整章节' },
  figures: { title: '图表与公式', label: '图表与公式', start: 'math', href: '/posts/algorithm/binary_search/#heading-3', link: '阅读二分查找' },
  layout: { title: '长文阅读', label: '长文阅读', start: 'responsive', href: '/posts/frontend/rendering/#heading-20', link: '读完整文章' },
  editor: { title: '动手写', label: '动手写', start: 'editor', href: '/posts/frontend/react-for-vue/#heading-1', link: '打开完整练习' },
  algorithm: { title: '算法回放', label: '算法回放', start: 'rewind', href: '/posts/algorithm/binary_search/#heading-4', link: '操作完整实验' },
  inspect: { title: '拆开看看', label: '拆开看看', start: 'replica', href: '/', link: '回首页看阿橘' },
  cart: { title: '一次点击', label: '一次点击', start: 'click', href: '/posts/frontend/click-to-screen/', link: '打开完整实验' },
  chat: { title: '问阿橘', label: '对话界面', start: 'stream', href: '/ask/#explore=reply-demo', link: '拆开一次真实回复' },
  trace: { title: '回复实录', label: '回复实录', start: 'replay', href: '/ask/#explore=reply-demo', link: '查看完整实录' },
  compose: { title: '写消息', label: '写消息', start: 'input', href: '/ask/', link: '去问阿橘' },
  build: { title: '构建与发布', label: '构建产物', start: 'hydrate', href: '/posts/js_core/#explore=article', link: '核对文章生成记录' },
  checks: { title: '发布检查', label: '发布检查', start: 'check', href: '/projects/#project-assettally', link: '查看优化实测' },
  loading: { title: '打开网页', label: '打开网页', start: 'preload', href: '/posts/js_core/#explore=article', link: '查看生成记录' },
}
export type Scene = keyof typeof scenes

export const chapters = [
  { title: '首页', pages: ['home', 'catalog', 'connections'] },
  { title: '读文章', pages: ['read', 'figures', 'layout'] },
  { title: '互动教程', pages: ['editor', 'cart', 'algorithm', 'inspect'] },
  { title: '问阿橘', pages: ['chat', 'compose', 'trace'] },
  { title: '构建与发布', pages: ['build', 'loading', 'checks'] },
] satisfies { title: string; pages: Scene[] }[]

// A spot locates a visible detail. Several details can lead to the same question.
export type Annotation = {
  scene: Scene
  id: string
  question?: string
  next?: { id: string; action: string }
  label: string
  tech: string
  when: string
  why: string
  how: string
  sample: string
}

export function pin(id: string, { topic, choose }: { topic: Annotation; choose: (id: string) => void }) {
  return { type: 'button' as const, 'data-pin': id, 'aria-pressed': id === topic.id, onClick: () => choose(id) }
}

export const notes: Annotation[] = [
  {
    scene: 'read', id: 'highlight', label: '代码高亮', tech: 'Shiki', when: '构建时',
    next: { id: 'highlight', action: '拆解原文的代码高亮' },
    why: '留意函数名 createCounter 和数字 0。编译文章时，Shiki 就用 Vesper 主题给它们上好了色。',
    how: '在 MDX 里用 js 代码围栏包住示例。把 @shikijs/rehype 加进 Vite 的 MDX 插件配置，构建后关掉浏览器脚本，代码依然有颜色。',
    sample: "rehypePlugins: [[rehypeShiki, { theme: 'vesper' }]]",
  },
  {
    scene: 'read', id: 'copy', label: '复制代码', tech: 'Clipboard API', when: '点击时',
    next: { id: 'reader', action: '对照 SDK 和手写源码' },
    why: '颜色来自 Shiki。点复制时，CodeBlock 逐层取出标签里的文字，拼回原来的换行和缩进，再交给浏览器。',
    how: '把 MDX 的 pre 映射到 CodeBlock。只取代码里的文本，去掉围栏末尾多出的一个换行。浏览器拒绝写入时，提示读者手动选择。',
    sample: 'await navigator.clipboard.writeText(text)',
  },
  {
    scene: 'read', id: 'toc', label: '目录跟随', tech: 'ResizeObserver', when: '阅读时',
    next: { id: 'mindmap', action: '用 AI 导读看章节脑图' },
    why: '图片加载后，后面的标题会往下移。ResizeObserver 发现正文变高，目录就重新测量标题位置。滚动时再判断你读到了哪一节。',
    how: '记录每个标题到页顶的距离。正文尺寸变化时按帧更新记录，再二分查找阅读线之前的最后一个标题。',
    sample: 'observer.observe(article)',
  },
  {
    scene: 'read', id: 'components', label: '正文里的点赞', tech: 'MDX + React', when: '阅读时',
    next: { id: 'map', action: '点读一个赞里的 JS' },
    why: '给阿橘多点几次赞，芝麻的数字不会跟着变。MDX 让组件出现在段落之间，React 更新数字，两个闭包各自保留一份计数。',
    how: '把计数器写成组件。初始化时给每只猫各调用一次 createCounter()。然后在 MDX 里导入组件，把它放在代码围栏下面。',
    sample: '<Counters />',
  },
  {
    scene: 'home', id: 'cat', label: '阿橘的视线', tech: 'SVG + 动画帧', when: '指针移动时',
    next: { id: 'explain', action: '调一调阿橘的转头幅度' },
    why: '点左上角的阿橘，让它换个方向看。用鼠标移动时，瞳孔跟着指针走，头也会轻轻转动。SVG 负责画，浏览器在下一帧更新位置。',
    how: '按 SVG 的实际宽度把指针坐标换算到 64 × 64 的画布。把一帧内的移动合并，只在下一帧更新眼睛和转头角度。',
    sample: 'requestAnimationFrame(draw)',
  },
  {
    scene: 'home', id: 'signature', label: '手写签名', tech: 'SVG 路径', when: '进入首页时',
    next: { id: 'words', action: '换种动画，让单词换位' },
    why: '签名是沿着笔迹画出的曲线。最后一笔下划线由短变长，就有了落笔的感觉。点签名可以再看一次。',
    how: '给路径设置 pathLength="1"，用 CSS 把虚线的偏移从 1 变为 0。本站用 sessionStorage 记住首页已经播放过。',
    sample: 'stroke-dasharray: 1',
  },
  {
    scene: 'home', id: 'codex', label: '工作台状态', tech: 'Codex Hooks', when: '开发时',
    why: '点一下小书桌，阿橘就开始敲键盘。真实工作台从开发工具收到忙碌或空闲的信号。这里的状态由你控制。',
    how: '开发 API 读取 Hooks 写下的忙闲标记。保存文章后，阿橘拿起笔写字。跑测试时它检查清单，服务器部署时它发射火箭。还可以分享网易云音乐的歌名和歌手。草稿和命令留在本机。',
    sample: 'working → <DeskCat working={working} />',
  },
  {
    scene: 'home', id: 'git', question: 'activity', label: '最近文章', tech: 'Git', when: '构建时',
    why: '首页的文章日期取自正文文件的提交记录。静态页面里已经有这份列表，所以动态接口暂时离线也能读。',
    how: '先从内容目录挑出已发布的文章。找出每个文件最近一次新增或修改的时间，按时间排序，生成首页用的数据。',
    sample: 'Git 提交 → 文章日期 → 最近动态',
  },
  {
    scene: 'home', id: 'activity', label: '项目动态', tech: 'Hono + SSE', when: '页面打开后',
    next: { id: 'parser', action: '拆开一段 SSE 字节流' },
    why: '服务端缓存 GitHub 的公开事件。有更新时，Hono 通过 SSE 把变化推送到打开的首页。阿橘回复时也用到了 SSE。',
    how: '先让接口返回一份最新列表，再订阅事件流。断开时仍能请求普通快照。记得在离开页面时取消订阅。',
    sample: 'GitHub → Hono → SSE → 时间线',
  },
  {
    scene: 'chat', id: 'stream', label: '流式回复', tech: 'AI SDK + SSE', when: '传输时',
    next: { id: 'parser', action: '分两次接收一个汉字' },
    why: 'AI SDK 把回答整理成一段段消息，SSE 沿同一次请求把它们送到浏览器。useChat 更新消息，React 把新文字接到末尾。',
    how: '先让接口分段返回一条固定回答，接通前端的 useChat，再连生成模型。一次网络读取可能包含多个事件，界面也能合并刷新。',
    sample: 'createUIMessageStreamResponse({ stream })',
  },
  {
    scene: 'chat', id: 'qwen', label: '生成讲解', tech: '千问', when: '服务端',
    next: { id: 'generate', action: '从模型输出到聊天气泡' },
    why: 'Hono 在服务端接收问题。需要讲解时，阿橘把问题和相关段落交给千问。只想找文章时，可以直接返回原文。',
    how: '用 Hono 接住问题，通过 AI SDK 的兼容接口连接百炼。本站默认用 qwen-plus，模型和密钥都在服务端配置。',
    sample: 'streamText({ model, messages })',
  },
  {
    scene: 'chat', id: 'bm25', label: '原文引用', tech: 'BM25', when: '检索时',
    next: { id: 'rerank', action: '换种检索，比较排名' },
    why: '先从站内文章找相关段落。BM25 会参考词在段落里出现的频率和它在全站有多常见。每段都留着回到原文的地址。',
    how: '按标题拆文章，保留锚点。用中文分词和代码标识符建立倒排索引，先验证「两只猫」能找到正确章节，再接模型。',
    sample: '简明 JavaScript → #heading-9',
  },
  {
    scene: 'chat', id: 'send', label: '发送问题', tech: 'useChat + Fetch', when: '提交时',
    next: { id: 'context', action: '追问「第二篇呢？」' },
    why: '输入框把问题交给 useChat。本站的传输层带上有限的对话历史和引用，发给 /api/chat。这里用的是本地示例。',
    how: '让输入框只管输入与提交，把请求和消息状态交给 useChat。设置自己的传输层，选出服务端需要的内容。',
    sample: 'POST /api/chat',
  },
  {
    scene: 'build', id: 'hydrate', label: '生成静态网页', tech: 'SidePages', when: '构建时',
    why: '文章正文和有颜色的代码先被写进 HTML。浏览器打开页面后，React 接管已有内容，复制和点赞按钮就能用了。',
    how: '让 SidePages 扫描 pages 目录，复用 Vite 的 MDX 编译配置。直接打开生成的网页，检查正文、标题和描述是否完整。',
    sample: "mode: 'static', hydrate: true",
  },
  {
    scene: 'build', id: 'assets', label: '提前加载模块', tech: 'AssetTally', when: '构建时',
    why: 'AssetTally 分析每页的依赖，按需在 HTML 里加上预加载提示，让浏览器更早发现脚本。本站的后处理也会补充提示。',
    how: '先保留一份原构建，再启用插件。对照每页 head 的变化，检查实际请求和交互时间。本站历史实测中下载量下降 12.58% 来自手动拆分依赖。',
    sample: "assetTally({ report: 'detailed' })",
  },
  {
    scene: 'build', id: 'knowledge', label: '文章知识库', tech: 'parse5', when: '构建时',
    next: { id: 'mindmap', action: '看看章节怎样变成脑图' },
    why: '同一篇文章还会被读一次。parse5 帮忙从最终网页里取出标题、段落和锚点，跳过复制按钮等控件，供阿橘搜索。',
    how: '从公开页面按章节提取文字，每段保留原文地址。按分类分片生成快照，服务端只在需要时读取对应分片。',
    sample: '静态 HTML → 章节 + 锚点 → 知识快照',
  },
  {
    scene: 'build', id: 'ci', label: '配对打包', tech: 'GitHub Actions', when: '检查通过后',
    why: '如果文章已经更新，助手还引用昨天的章节，链接就可能失效。本站在同一次构建中打包网页和 API，文件名用同一个提交编号。',
    how: '从一份静态网站开始。等接入助手，再把知识快照和 API 一起打包，发布前核对双方版本。',
    sample: 'dist/ + build/api/ → 同一提交',
  },
  {
    scene: 'read', id: 'anchors', label: '章节链接', tech: 'rehype', when: '编译时',
    next: { id: 'hints', action: '跳进折叠的事件循环题' },
    why: '文章再长，链接末尾的 #heading-9 也能把你带回这两只猫。标题有固定的 id，修改标题文字时仍可以保留旧书签。',
    how: '给需要长期引用的标题指定 id，其余标题交给编译插件编号。复制地址时保留阅读模式，只替换章节锚点。',
    sample: '<h3 id="heading-9">两只猫，各自计数</h3>',
  },
  {
    scene: 'build', id: 'routes', label: '文件变网址', tech: 'SidePages', when: '构建时',
    why: '文件名里的 Index 去哪儿了？本站约定用大写的 Index.mdx 作为目录首页，读者只需要记住它所在的路径。',
    how: '把写作目录设为 pages，把 Index 注册为目录入口。构建后，直接访问带末尾斜杠的地址检查正文。',
    sample: "indexNames: ['Index']",
  },
  {
    scene: 'catalog', id: 'filters', label: '搜索与筛选', tech: 'React Router', when: '输入时',
    next: { id: 'study', action: '按可用时间挑几篇文章' },
    why: '先搜「核对证据」，再换成「RAG」，看看文章列表和下面的网址怎么变。带着条件打开文章索引，刷新后还能接着找。',
    how: '用 URLSearchParams 保存筛选条件。把输入拆成多个词，逐一匹配标题、分类、摘要和主题。示例只预览目标网址。',
    sample: "params.set('q', query)",
  },
  {
    scene: 'catalog', id: 'catalog', label: '文章与分类', tech: 'TypeScript', when: '整理内容时',
    next: { id: 'topics', action: '看看阿橘的功能目录' },
    why: '这里的文章和总数来自本站正在用的内容目录。切换分类时，只统计已有正文、允许公开的文章。',
    how: '在一份目录里记录状态、顺序和所属系列。导航、索引、推荐与上下篇从这里读取，发布一篇文章只改一处。',
    sample: "articles.filter(a => a.status === 'published')",
  },
  {
    scene: 'catalog', id: 'vectors', question: 'catalog', label: '话题空间', tech: '向量点积', when: '滑动时',
    why: '滑到中间，为什么《AI 写完代码，谁来运行和改错？》排第一？它在「AI 编程」上有 3 分，在「工具调用」上有 2 分。各占一半时共得 2.5 分。试试只看工具调用。',
    how: '每篇文章的各项话题权重组成一个向量。滑块只分配两个话题的比重，其余维度为零。两组数逐项相乘再求和，取得分为正的前三篇。同分先比较左侧权重，再按目录顺序排列。',
    sample: 'score = (left * (100 - percent) + right * percent) / 100',
  },
  {
    scene: 'catalog', id: 'lazy', label: '切换文章', tech: 'React Router + Vite', when: '打开文章时',
    why: '点一个标题，下面的预览就跟着换。真实网站先显示目录，等打开文章才加载它的正文和阅读布局。',
    how: '用 import.meta.glob 得到一组导入函数。路由匹配时调用当前文章的函数，和阅读布局一起加载。',
    sample: "import.meta.glob('/pages/**/*.mdx')",
  },
  {
    scene: 'catalog', id: 'head', label: '标题与网址', tech: '页面元数据', when: '切页时',
    why: '每换一篇文章，页面标题和规范网址都跟着变。这份预览和真实网页调用同一个 getPageMetadata 函数。',
    how: '生成静态 HTML 时写好 title、description、canonical。站内跳转完成后再用相同目录更新浏览器标签页。',
    sample: 'document.title = metadata.title',
  },
  {
    scene: 'figures', id: 'math', label: '数学公式', tech: 'KaTeX', when: '编译时',
    why: '把价格表从中间分开，先算出中点。点公式能在原稿与排版之间切换。分数线和取整符号在构建时就排好了。',
    how: '在 MDX 里用美元符号包住公式，交给 remark-math 识别、rehype-katex 排版。含公式的模块按需加载样式。',
    sample: 'remarkMath → rehypeKatex → HTML + MathML',
  },
  {
    scene: 'figures', id: 'tables', label: '横滑表格', tech: 'GFM + React', when: '阅读时',
    why: '试着把最后一个价格滑进来。表格比正文宽时，只有它自己横向滚动。滑到边缘，提示也会跟着换边。',
    how: '让 remark-gfm 解析表格，再映射到 ArticleTable。根据可视宽度、内容宽度和滚动位置决定是否显示提示。',
    sample: 'scrollWidth > clientWidth',
  },
  {
    scene: 'figures', id: 'diagrams', label: '流程图', tech: 'Mermaid', when: '打开示例时',
    next: { id: 'nodes', action: '沿着 AI SDK 的连线走' },
    why: '从「比较价格」到「缩小范围」的箭头来自一段文本。点图看原稿，再切回去，浏览器会按这些关系画出 SVG。',
    how: '等图表出现在页面中再加载 Mermaid。预留高度，排队渲染多张图，避免测量时相互影响。',
    sample: 'flowchart LR\n  A[比较价格] --> B[缩小范围]',
  },
  {
    scene: 'figures', id: 'zoom', label: '放大图表', tech: 'Dialog + Pointer Events', when: '点放大时',
    why: '放大后可以缩放和拖动，关闭时焦点回到原按钮。文章配图和项目截图也复用同一个预览窗口。',
    how: '用原生 dialog 打开预览。记录每个指针的位置，用两指间距计算缩放比例，关闭时恢复焦点。',
    sample: 'dialog.showModal()',
  },
  {
    scene: 'editor', id: 'editor', label: '编辑代码', tech: 'React + textarea', when: '输入时',
    next: { id: 'snapshot', action: '点气泡找 React 源码' },
    why: '把「阿橘」改成自己的名字，再点运行。输入框只管理源码，编辑时保留上次的运行结果，方便两边对照。',
    how: '用受控 textarea 保存文本。教程支持防抖和手动运行，给每次编译编号，过期的返回值直接丢弃。',
    sample: "submit(source, 'now')",
  },
  {
    scene: 'editor', id: 'compiler', label: '编译 TSX', tech: 'TypeScript Worker', when: '点运行时',
    next: { id: 'training', action: '让 Worker 训练猫门' },
    why: '这里和教程用同一个编译器。点运行，Worker 会把 TSX 转成 JavaScript。试试删掉结束标签，看看错误落在哪一行。',
    how: '把 transpileModule 放进独立 Worker，传入源码，取回 JavaScript 或语法诊断。完整的类型检查仍交给项目构建。',
    sample: 'worker.postMessage({ id, source })',
  },
  {
    scene: 'editor', id: 'sandbox', label: '隔离预览', tech: 'iframe + MessageChannel', when: '运行时',
    next: { id: 'snapshot', action: '从聊天界面追到源码' },
    why: '点几下预览里的按钮，再运行一次，计数会归零。每次成功编译都会创建新的沙箱，外面的编辑区依然保留。',
    how: '复用独立打包的 React 运行环境。每次运行打开一条消息通道，接收就绪与错误信息，卸载时关闭端口。',
    sample: '<iframe sandbox="allow-scripts" />',
  },
  {
    scene: 'editor', id: 'draft', label: '练习草稿', tech: 'localStorage', when: '恢复练习时',
    why: '存一份草稿，改几行再恢复。真实教程会按难度保存到本机。这里的草稿只在当前示例里保留，离开就清空。',
    how: '把保存和执行分开。恢复草稿时只填回文本，等读者手动运行。存储不可用时仍允许编辑。',
    sample: "submit(restored, 'pause')",
  },
  {
    scene: 'algorithm', id: 'rewind', label: '单步与倒放', tech: 'React', when: '回放时',
    next: { id: 'attention', action: '逐轮回放注意力训练' },
    why: '试着退回上一步。每次比较都留下左右边界和中点，前进和后退只要切换当前步骤，已排除的价格也能恢复。',
    how: '先让算法产生一组步骤，再用播放器维护当前位置。价格、说明和代码从同一步读取数据。',
    sample: 'const frame = frames[index]',
  },
  {
    scene: 'algorithm', id: 'lines', label: '代码行跟随', tech: 'Shiki + CSS', when: '切换步骤时',
    next: { id: 'tutor', action: '选中第 46 行问阿橘' },
    why: '当前价格至少 100 元，就向左找更早的一件。点代码推进一步，亮起的行会跟着判断结果走。',
    how: '保留 Shiki 生成的行节点。让每步记录对应的行号，渲染时更新 data-line，CSS 只改变那一行的底色。',
    sample: '[data-line="3"] .line:nth-child(3)',
  },
  {
    scene: 'algorithm', id: 'overflow', label: '长代码横滑', tech: 'CSS + ResizeObserver', when: '阅读时',
    why: '把代码窗口收窄，滑到行尾。正文保持原来的宽度，工具栏也留在原处。窗口重新变宽后，滚动提示自动消失。',
    how: '把工具栏放在 pre 外面，只让 pre 滚动。监听宽度变化，确实有内容溢出时再开放键盘滚动。',
    sample: 'pre { overflow-x: auto }',
  },
  {
    scene: 'inspect', id: 'portal', label: '跨页面板', tech: 'React Portal', when: '切页时',
    next: { id: 'guide', action: '跟着智能导览逛本站' },
    why: '切换示例中的首页和文章，面板里的参数会留下来。真实站点把探索状态放在共用布局中，面板通过 Portal 挂载。',
    how: '让面板状态的生命周期长于单篇文章。用 createPortal 把它画在正文外，避免被文章的滚动容器裁剪。',
    sample: 'createPortal(panel, document.body)',
  },
  {
    scene: 'inspect', id: 'targets', label: '编号定位', tech: 'useSyncExternalStore', when: '选择目标时',
    next: { id: 'topics', action: '从功能目录选一个实验' },
    why: '点编号切换观察目标。真实页面里的组件挂载后会登记位置，探索层根据当前元素的尺寸和坐标摆放编号。',
    how: '让组件注册自己的引用，卸载时注销。用 useSyncExternalStore 订阅列表，布局变化后重新测量。',
    sample: 'target.getBoundingClientRect()',
  },
  {
    scene: 'inspect', id: 'replica', label: '独立实验', tech: 'React + TypeScript', when: '调参数时',
    next: { id: 'explain', action: '带着这个角度继续调' },
    why: '拖动滑杆，观察两只猫。实验里的猫转过头，原来的猫保持不动。两者调用相同的计算函数，各自保存参数。',
    how: '把位置计算抽成纯函数。只在副本中改变转头幅度，保留一份初始值，就能随时复原。',
    sample: 'lookAt(x, y, { ...catDefaults, rotation })',
  },
  {
    scene: 'inspect', id: 'raw', label: '查看源码', tech: 'Vite 原文导入', when: '打开源码时',
    next: { id: 'explain', action: '调完参数，让阿橘解释' },
    why: '点开源码，看到的是计算阿橘转头角度的那一行。修改原函数再构建，示例里的代码也会同步改变。',
    how: '明确列出允许展示的模块，让 Vite 把文件作为字符串导入。用文本节点展示，不执行字符串。',
    sample: "import source from './catMotion.ts?raw'",
  },
  {
    scene: 'inspect', id: 'share', label: '复现实验', tech: 'Zod + URL', when: '分享时',
    next: { id: 'guide', action: '试试分享整条导览路线' },
    why: '先调一个转头幅度，再打开实验链接。链接里带着当前参数，真实的「拆开看看」会重新打开同一个角度。',
    how: '用 Zod 核对版本、目标和参数范围，再把快照编码进 URL 片段。恢复前再次校验，参数过期时给出提示。',
    sample: 'shareUrl(snapshot, location)',
  },
  {
    scene: 'trace', id: 'replay', label: '回复时间线', tech: 'Performance API', when: '记录时',
    next: { id: 'proxy', action: '试试把回复攒到最后' },
    why: '这是本站一次公开提问的实录。拖动时间线，看看文字抵达、推荐卡返回和气泡更新的顺序。时间从这次提问开始计算。',
    how: '分别在请求、流读取、工具结果和界面提交处记下相对时间。只用固定的公开样本做演示。',
    sample: 'performance.now() - start',
  },
  {
    scene: 'trace', id: 'direct', label: '站内直达', tech: '本地检索', when: '收到问题时',
    next: { id: 'limits', action: '追踪真实回复的来源' },
    why: '这次读者只想找文章。运行在 Node.js 上的问答服务识别意图，直接检索并返回推荐。整段回答也通过 SSE 送达，全程没有调用模型。',
    how: '为明确的站内查找先写一条直达路径。检索结果足够时直接组织推荐，只有需要讲解时才进入生成流程。',
    sample: '查找文章 → 搜索 → 推荐',
  },
  {
    scene: 'trace', id: 'transport', label: '从字节到气泡', tech: 'AI SDK + React', when: '接收时',
    next: { id: 'proxy', action: '开关缓冲，看首字时间' },
    why: '139.1 毫秒时文字已经到达，界面还没显示。到 174.5 毫秒，读者才看到这段话。试着在这两个时刻之间来回切换。',
    how: '让 DefaultChatTransport 解析消息，在传输层和 React 提交后分别记录数据。网络读取次数、消息段数和显示次数要分开看。',
    sample: '读取 → text-delta → React 提交',
  },
  {
    scene: 'trace', id: 'tools', label: '推荐卡片', tech: 'AI SDK 工具', when: '结果返回时',
    next: { id: 'mcp', action: '试试只用 MCP 分发' },
    why: '这次推荐返回了一篇文章。页面识别 recommendArticles 的结果，把它渲染成能打开的站内卡片。直达路径也能提供这种结构化结果。',
    how: '给每类工具约定输入与结果结构。前端按工具名和状态选择组件，收到完整结果后再启用链接。',
    sample: 'recommendArticles → 1 篇文章',
  },
  {
    scene: 'trace', id: 'citations', label: '引用原文', tech: 'Markdown + 锚点', when: '阅读时',
    next: { id: 'rerank', action: '看引用的证据怎么排序' },
    why: '推荐卡保留了文章地址。遇到具体章节时，阿橘还可以带上标题锚点，读者能从回答直接回到对应段落。',
    how: '提取知识时保存原文路径和标题 id。生成引用时只使用已核对的文章与章节，避免链接指到不存在的段落。',
    sample: '/posts/ai/rag-knowledge-base/',
  },
  {
    scene: 'checks', id: 'check', label: '链接校验', tech: 'Node.js', when: '构建后',
    why: '试着改掉链接末尾的编号。文件还在，目标标题却不见了。本站会逐页检查站内链接和锚点，让这种错误在发布前暴露。',
    how: '解析生成的 HTML，按网址收集标题 id。检查每个站内链接的目标页面和片段，失败时报告来源路径。',
    sample: 'npm run check:content',
  },
  {
    scene: 'checks', id: 'budget', label: '体积预算', tech: 'Vite + gzip', when: '构建后',
    why: '把一份大依赖从按需加载换到共享入口，看看预算怎么变。这里用示意体积和本站的真实预算。体积不能直接代表首屏耗时。',
    how: '从 Vite 清单提取所有页面共用的静态依赖，用 gzip 统计。分别约束共享脚本、共享样式和单页模块。',
    sample: 'npm run check:performance',
  },
  {
    scene: 'checks', id: 'playwright', label: '交互测试', tech: 'Playwright', when: '发布前',
    why: '静态 HTML 里有按钮，接管失败时也可能点不动。试着让示例按钮失去响应，再检查点赞结果。',
    how: '用桌面和手机浏览器访问生产预览。按可见名称点击控件，断言读者真正看到的结果。',
    sample: "await expect(likes).toHaveText('1')",
  },
  {
    scene: 'checks', id: 'deploy', label: '版本配对', tech: 'GitHub Actions + ECS', when: '发布时',
    why: '网站已经更新，助手的知识却停留在上一版，引用就可能错位。点发布包切换版本，看看哪一对能一起上线。',
    how: '用同一提交编号标记网页与 API。部署时核对知识版本、保留上一版并进行健康检查。这里仅模拟版本检查。',
    sample: 'site.commit === api.commit',
  },
  {
    scene: 'connections', id: 'curves', label: '图谱连线', tech: 'SVG 贝塞尔曲线', when: '布局时',
    next: { id: 'curves', action: '分别拖动两个控制点' },
    why: '拖动滑杆，试着把连线拉直。节点的位置不变，沿途的两个控制点决定曲线怎样拐弯。这里用的就是技能图谱里的连线函数。',
    how: '先给节点分配坐标，再从起点和终点各拉出一个控制点。让节点和路径共用一套坐标，平移或缩放时就不会散开。',
    sample: 'const { path } = skillCurve(from, to, false, bend, bend)',
  },
  {
    scene: 'connections', id: 'uses', label: '关联工具', tech: 'Git + Markdown', when: '同步时',
    why: '点 Google Chrome，看看它关联了哪项技能、哪个项目和哪篇文章。工具清单来自我的 setup 仓库，网站用工具编号把几处内容串起来。',
    how: '固定一次 Git 提交，从 Markdown 提取工具数据。只在关联表里存编号，显示时从各自的目录取名称和地址。',
    sample: "toolRelations['google-chrome']",
  },
  {
    scene: 'connections', id: 'projects', label: '项目截图', tech: 'React + MediaPreview', when: '查看项目时',
    why: '点开 WebProbe 的发布中心，放大看某一行。项目页和文章配图使用同一个预览窗口，关闭后可以接着操作刚才的按钮。',
    how: '按钮保存触发元素，打开预览时传入同一张图片的地址和说明。用原生对话框限制焦点，退出时把焦点还给按钮。',
    sample: '<MediaPreview src={image} label={title} trigger={button} onClose={close} />',
  },
  {
    scene: 'layout', id: 'responsive', label: '宽窄切换', tech: 'CSS 容器查询', when: '排版时',
    next: { id: 'words', action: '看单词怎样移动换位' },
    why: '切换阅读宽度，看看目录和插图的位置。这个示例按容器宽度重排同一段正文，手机上也能试。本站幕后本身也这样决定批注放在右边还是下方。',
    how: '给外框声明 container-type，再在内部用 @container 改网格列数。用浏览器测量可用空间，避免用设备名称猜布局。',
    sample: '@container (width < 380px) { .columns { grid-template-columns: 1fr } }',
  },
  {
    scene: 'layout', id: 'reading', label: '章节导航', tech: 'React Router + 锚点', when: '换章节时',
    next: { id: 'hints', action: '跳到事件循环推演题' },
    why: '在两个章节间切换，标题、插图和原文链接会一起变。真实文章还会展开目标所在的折叠区，让浏览器把焦点移到标题上。',
    how: '用稳定的标题 id 组织章节。切章时保留阅读模式等查询参数，只更新网址片段。示例把目标网址放在「去原文」上。',
    sample: '/posts/frontend/rendering/?mode=read#heading-14',
  },
  {
    scene: 'layout', id: 'images', label: '图片占位', tech: 'HTML 宽高属性', when: '图片到达前',
    why: '点插图模拟它还没下载好，再试试取消占位。提前告诉浏览器这张图是 1200 × 760，下面那句话就不用等图片到达后再挪位置。',
    how: '给 img 写上原始宽高，再用 CSS 按比例缩放。本站的图片插件在编译时读取尺寸，手写的 ArticleImage 也会传入宽高。',
    sample: '<img width="1200" height="760" style="max-width:100%;height:auto" />',
  },
  {
    scene: 'cart', id: 'vue', label: '挂载购物车', tech: 'Vue 3 + React', when: '打开实验时',
    next: { id: 'patterns', action: '换一笔会员订单核对运费' },
    why: '试着卸载再装回购物车。数量会重置，外面的说明还在。React 留出一块空白区域，里面的购物车交给 Vue 管理。',
    how: '在 Effect 中把 Vue 应用挂到 ref 指向的元素上。组件消失时卸载应用，并断开观察器，避免上一轮实验继续更新。',
    sample: 'app.mount(host)\nreturn () => app.unmount()',
  },
  {
    scene: 'cart', id: 'click', label: '点击慢放', tech: 'Vue nextTick', when: '点击时',
    next: { id: 'tasks', action: 'DOM 更新后何时绘制？' },
    why: '加一罐，比较写入时和更新后的两个读数。数量已经加一，按钮旁边的 DOM 还显示旧值。等 Vue 刷新完这一批更新，两边才一致。',
    how: '点击时先改响应式数据，立即读一次页面文字。等待 nextTick 后再读一次。这里显示的是同一次点击留下的两个真实读数。',
    sample: 'count.value++\nconst before = output.textContent\nawait nextTick()\nconst after = output.textContent',
  },
  {
    scene: 'cart', id: 'inspector', label: '观察 DOM', tech: 'MutationObserver', when: '页面变化时',
    next: { id: 'hints', action: '猜猜微任务的执行顺序' },
    why: '点开节点，再给购物车加一罐。下面的文字来自浏览器里的数量节点。即使渲染购物车的是 Vue，旁边的 React 也能观察到它变了。',
    how: '只观察数量节点的子节点和文字变化，回调里读取 textContent。离开实验时调用 disconnect，别继续观察已经移除的元素。',
    sample: 'observer.observe(output, { childList: true, subtree: true, characterData: true })',
  },
  {
    scene: 'cart', id: 'language', label: '代码栏名称', tech: 'React Context', when: '渲染代码时',
    next: { id: 'reader', action: '把两份源码放在一起读' },
    why: '在「框架名」和「语言名」之间切换。代码仍是那段 JavaScript，工具栏可以标出它属于 Vue。读对照教程时就知道自己在看哪一边。',
    how: '默认从代码围栏的语言标记读名称。需要强调框架时，在外层提供 codeLabel，让 CodeBlock 优先显示这个值。',
    sample: '<codeLabel.Provider value="Vue">{children}</codeLabel.Provider>',
  },
  {
    scene: 'algorithm', id: 'panorama', label: '步骤全景', tech: 'React Portal + dialog', when: '切换步骤时',
    next: { id: 'nodes', action: '换到 AI SDK 全景图' },
    why: '播放到一半，打开全景选一个中点。回放会暂停，关掉全景也不会丢进度。教程的全景入口和正文共用同一份步骤状态。',
    how: '用 Portal 把对话框挂到页面外层，打开时停止播放器。选中步骤后更新当前位置，关闭时回到入口按钮。',
    sample: 'createPortal(<StepMap />, document.body)',
  },
  {
    scene: 'compose', id: 'input', label: '输入与换行', tech: 'React + ResizeObserver', when: '输入时',
    next: { id: 'privacy', action: '查看对话保存方式' },
    why: '多写几行，输入框会长高。电脑上按 Shift + Enter 换行，输入法选词时按回车也不会误发。这里只播放固定示例，输入内容不会发给服务器。',
    how: '复用聊天页的 useComposer。文字变化或容器变窄时按 scrollHeight 重算高度，处理回车前检查输入法是否正在组字。',
    sample: 'if (event.nativeEvent.isComposing || event.shiftKey) return',
  },
  {
    scene: 'compose', id: 'mood', label: '阿橘的表情', tech: 'React 状态与 Context', when: '对话时',
    why: '点阿橘预演一次，再试试自己输入和发送。写字、思考、回复时它看的方向不同。真实页头只收到对话阶段，不需要读取你写的字。',
    how: '聊天区把输入焦点、草稿是否为空和回复阶段归纳成一个状态，通过 Context 通知页头。这里把同样的几个姿态放到例子里。',
    sample: "const activity = busy ? 'thinking' : typing ? 'typing' : 'idle'",
  },
  {
    scene: 'compose', id: 'markdown', label: '回复排版', tech: 'react-markdown', when: '收到文字后',
    next: { id: 'follow', action: '回复时试试往上翻' },
    why: '点回答，在原始文字和排版结果之间切换。聊天页会先把已经到达的文字显示出来，等 Markdown 组件准备好，再排出加粗和行内代码。',
    how: '用 Suspense 包住按需加载的解析组件，等待期间直接显示文本。正式排版使用 react-markdown，忽略原始 HTML。',
    sample: '<Suspense fallback={text}><StreamingMarkdown text={text} /></Suspense>',
  },
  {
    scene: 'compose', id: 'reply-code', label: '回答里的代码', tech: 'Markdown + CodeBlock', when: '渲染回复时',
    next: { id: 'snapshot', action: '点气泡看渲染代码' },
    why: '点代码比较围栏和代码块。按钮和文章里一样，动态回复没有经过文章构建时的 Shiki 着色。点「复制」会把这段示例写入剪贴板。',
    how: '把 Markdown 的 pre 映射到站内 CodeBlock。复用语言名称、横向滚动和复制逻辑，行内代码仍然直接排在句子里。',
    sample: '<Markdown components={{ pre: CodeBlock }}>{text}</Markdown>',
  },
  {
    scene: 'compose', id: 'abort', label: '停止与重试', tech: 'AbortController', when: '中断时',
    next: { id: 'history', action: '对比超时和主动停止' },
    why: '开始回放后点停止，已收到的字会留下。重试会从头开始。这里取消的是本地计时任务，真实聊天还会把取消信号传给请求和上游生成服务。',
    how: '每轮任务使用独立的 AbortController。收到取消信号后停止后续更新。检查结束事件，区分读者主动停止和连接意外断开。',
    sample: 'const controller = new AbortController()\ncontroller.abort()',
  },
  {
    scene: 'loading', id: 'redirect', label: '旧址跳转', tech: 'URL + 静态 HTML', when: '打开旧链接时',
    why: '试试旧版闭包文章的链接。文章合并后，原来的第 4 节对应《简明 JavaScript》的第 9 节。浏览器会把旧书签带到新位置。',
    how: '构建时给旧网址生成兼容页面。服务器收不到井号后的片段，旧章节需要在浏览器里查映射表。这里用其中一条记录演示。',
    sample: '/posts/js_core/closure/#heading-4 → /posts/js_core/#heading-9',
  },
  {
    scene: 'loading', id: 'preload', label: '请求顺序', tech: 'modulepreload', when: '解析 HTML 时',
    why: '点时间条切换预加载。提前把文章模块和阅读布局写进 HTML，浏览器就能更早发现它们。条形图只表示请求顺序，长度不代表实测耗时。',
    how: '构建结束后核对页面清单，为当前页面需要的模块补上 modulepreload。只预加载会用到的模块，避免挤占其他资源。',
    sample: '<link rel="modulepreload" href="/assets/reader.js" />',
  },
  {
    scene: 'loading', id: 'fallback', label: '加载异常', tech: 'React Router 错误页', when: '加载失败时',
    why: '试试模块加载失败，再点重试。页面暂时打不开和地址不存在有不同的处理方式，前者可以重载，后者需要换一个入口。',
    how: '保留共用布局，把等待提示、路由错误边界和未知路径分开。这个局部演练不会断开网络或真的刷新页面。',
    sample: '{ path: "*", element: <NotFound /> }',
  },
  {
    scene: 'loading', id: 'report', label: '核对构建记录', tech: 'SidePages + Vite', when: '构建后',
    why: '读取这篇文章的构建记录，比较 MDX 原稿和生成的 HTML。两者包含的内容不同，显示的是文件字节数，不能当作网络下载量。',
    how: '编译时记录原稿和标题位置，再分析生成的 HTML。读取时核对结构和文章路径，缺少产物时明确标出不可用的字段。',
    sample: "fetch('/posts/js_core/article-trace.json')",
  },
]

// Additional actions share a concrete task, not just the same example page.
const related = [
  ['highlight', 'reader', 'map'], ['mindmap', 'hints'],
  ['parser', 'generate', 'context'], ['generate', 'rerank'],
  ['guide', 'topics'], ['proxy', 'limits'], ['tasks', 'hints'],
  ['follow', 'snapshot'], ['attention', 'nodes'],
]

export function nextSteps(topic: Annotation) {
  if (!topic.next) return []
  const primary = topic.next.id
  const seen = new Set<string>()
  return [topic, ...notes.filter(n => n.scene === topic.scene)].flatMap(({ next }) => {
    if (!next || seen.has(next.id)) return []
    if (next.id !== primary && !related.some(group => group.includes(primary) && group.includes(next.id))) return []
    const target = parts.find(p => p.id === next.id)?.target
    if (typeof target !== 'object') return []
    seen.add(next.id)
    return [{ ...next, target }]
  })
}

export const notesFor = (p: Part) => notes.filter(note => (note.question ?? note.id) === p.id)
export const spotPath = (spot: string) => '?spot=' + spot

// The permanent A–I numbers identify questions. These eight rows group them by use.
export const sections = [
  { id: 'site', title: '生成网页', stack: ['MDX 写正文', 'SidePages 生成 HTML', 'React 接管交互'] },
  { id: 'read', title: '阅读文章', stack: ['ResizeObserver 跟随目录', 'KaTeX 排公式', 'Mermaid 画图'] },
  { id: 'code', title: '代码示例', stack: ['Shiki 高亮', 'CodeBlock 复制', 'Worker + iframe 运行示例'] },
  { id: 'lessons', title: '互动教程', stack: ['React 管理步骤', 'SVG 画全景', 'Web Worker 训练模型'] },
  { id: 'home', title: '首页与动态', stack: ['SVG 画阿橘', 'Git 提供日期', 'SSE 推送动态'] },
  { id: 'chat', title: 'AI 问答', stack: ['BM25 检索原文', '千问生成回答', 'AI SDK + SSE 流式显示'] },
  { id: 'explore', title: '拆开看看', stack: ['Portal 挂载面板', '构建记录追溯原稿', 'URL 分享实验'] },
  { id: 'release', title: '优化与发布', stack: ['AssetTally 预加载', 'Playwright 测试', 'GitHub Actions 打包'] },
]

const byNumber: Record<string, string> = {
  A05: 'site', A06: 'site', B01: 'site', E08: 'explore', I05: 'chat', I06: 'home', I11: 'chat',
  A: 'home', B: 'read', C: 'code', D: 'lessons', E: 'site', F: 'chat', G: 'chat', H: 'explore', I: 'release',
}
export const directory = sections.map(section => ({
  ...section, items: parts.filter(p => (byNumber[p.no] ?? byNumber[p.no[0]]) === section.id),
}))
