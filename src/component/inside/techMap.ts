// IDs are also the destination in the full example. Only the short map copy lives here.
export const stacks = [
  { title: '写作与内容', items: [
    { id: 'components', name: 'MDX', job: '嵌入组件', text: '我把正文和组件写在同一份 .mdx 文件里。原稿中的 <Counters /> 就是两只猫。' },
    { id: 'highlight', name: 'Shiki', job: '代码高亮', text: '编译时，Shiki 给函数名和数字加上颜色。切换配色，代码本身一字没变。' },
    { id: 'anchors', name: 'rehype', job: '章节链接', text: '编译时给标题加上固定的 ID，目录、分享链接和阿橘的引用都能找到这一节。' },
    { id: 'tables', name: 'GFM', job: '表格', text: '原稿里用竖线分列。remark-gfm 识别表格，文章组件让宽表在小屏上单独横滑。' },
  ] },
  { title: '页面与交互', items: [
    { id: 'react', name: 'React', job: '更新界面', text: '点一下阿橘或芝麻。各自的计数器记住赞数，React 把新数字显示在按钮上。' },
    { id: 'cat', name: 'SVG', job: '阿橘转头', text: '阿橘的眼睛、胡须和脸是分开画的。移动注视点，看看它们怎样跟着转。' },
    { id: 'filters', name: 'React Router', job: '站内导航', text: '栏目和筛选条件写进网址。切换文章时，浏览器保留页面外壳，再换入正文。' },
    { id: 'compiler', name: 'TypeScript', job: '代码实验', text: '点运行后，教程把 TSX 交给 Web Worker 编译，再把结果送进独立的 iframe。' },
  ] },
  { title: '构建与发布', items: [
    { id: 'lazy', name: 'Vite', job: '按页拆包', text: '构建时按页面拆分模块。打开文章只加载当前页和它的依赖，别的正文留到访问时。' },
    { id: 'hydrate', name: 'SidePages', job: '生成网页', text: '构建时逐页生成 HTML。即使浏览器还没执行脚本，也能读到标题、正文和代码。' },
    { id: 'assets', name: 'AssetTally', job: '提前加载', text: '检查每页产物，给合适的模块加预加载提示。对比请求的起点，文件大小没有变。' },
    { id: 'ci', name: 'GitHub Actions', job: '检查打包', text: '检查通过后，同一次提交生成静态站和 API 两个包，页面和阿橘的知识快照一起更新。' },
  ] },
  { title: '问答与服务', items: [
    { id: 'bm25', name: 'BM25', job: '找原文', text: '阿橘从文章里找相关章节。换个问题，看看这三个章节里哪一节最合适。' },
    { id: 'qwen', name: '千问', job: '生成讲解', text: '需要模型讲解时，服务器把问题和相关段落交给千问。这里可以模拟服务不可用的情况。' },
    { id: 'stream', name: 'SSE', job: '流式传输', text: '同一次请求里，服务端把文字分成事件陆续发回。暂停这段示意回复，看看每次收到的文字。' },
    { id: 'transport', name: 'AI SDK', job: '组装回复', text: 'AI SDK 解析事件，useChat 更新消息。React 把文字和引用呈现在同一条回复里。' },
  ] },
] as const

export type Tech = typeof stacks[number]['items'][number]
export const techs: readonly Tech[] = stacks.flatMap(group => [...group.items])
export const exampleFor = (id: Tech['id']) => id === 'react' ? 'components' : id

// The selected tool occupies the middle position in its local context.
export const neighbours: Record<Tech['id'], [string, string]> = {
  components: ['正文', 'React 组件'], highlight: ['代码块', '彩色 HTML'],
  anchors: ['小标题', '章节链接'], tables: ['表格语法', '网页表格'],
  react: ['静态网页', '按钮响应'], cat: ['注视点', '阿橘转头'],
  filters: ['筛选条件', '站内网址'], compiler: ['TSX', '预览窗口'],
  lazy: ['页面源码', '独立模块'], hydrate: ['React 页面', '静态 HTML'],
  assets: ['静态 HTML', '预加载提示'], ci: ['提交', '发布包'],
  bm25: ['读者提问', '相关原文'], qwen: ['问题和原文', '讲解'],
  stream: ['服务端', '浏览器'], transport: ['SSE 事件', '聊天气泡'],
}

// Where this feature runs, including the two sides of a hand-off.
export const environments = ['构建时', '浏览器', '服务端'] as const
type Environment = typeof environments[number]
export const roles: Record<Tech['id'], { at: Environment[]; why: string }> = {
  components: { at: ['构建时'], why: '文章里既有文字也有实验。MDX 让组件和讲解放在一起，改动时只需要找到这一份原稿。' },
  highlight: { at: ['构建时'], why: '同一段代码的颜色对每位读者都一样。提前算好，浏览器就不用为普通代码块下载语法分析器。' },
  anchors: { at: ['构建时'], why: '标题在编译时就有了地址。即使脚本还没加载，直接打开分享链接也能到达对应章节。' },
  tables: { at: ['构建时'], why: '用纯文本就能维护表格，生成的 HTML 也保留了表头和单元格。窄屏滚动交给浏览器的 CSS。' },
  react: { at: ['构建时', '浏览器'], why: 'SidePages 构建时用 React 生成可读的 HTML，浏览器再用相同的组件接好交互。两只猫各自记数靠闭包，React 负责显示。' },
  cat: { at: ['浏览器'], why: '移动视线时只需调整少数图形。SVG 放大后仍然清晰，阿橘也可以跟随触摸或鼠标移动。' },
  filters: { at: ['浏览器'], why: '把筛选条件放进网址，刷新和分享都能回到相同的结果，浏览器的返回键也能正常工作。' },
  compiler: { at: ['浏览器'], why: '代码实验需要现场编译改过的示例。把编译放进 Worker，读者在等待时还能滚动和编辑。' },
  lazy: { at: ['构建时'], why: '教程中可能包含编辑器或图表。按页拆分代码，可以避免读一篇短文就下载所有实验。' },
  hydrate: { at: ['构建时'], why: '同一篇公开文章可以在发布时生成一次，读者访问静态文件就能看到正文，服务器无需为每次阅读重新渲染。' },
  assets: { at: ['构建时'], why: 'Vite 已经拆好了模块。生成网页后再逐页检查，才知道哪些脚本值得提前请求，哪些样式适合内联。' },
  ci: { at: ['构建时'], why: '网页和阿橘的资料来自同一次构建，可以减少文章更新后引用仍指向旧版本的情况。' },
  bm25: { at: ['服务端'], why: '章节标题、术语和代码名都能作为检索线索。BM25 可以按词匹配，对小型文章库也不需要额外的向量服务。' },
  qwen: { at: ['服务端'], why: '站内服务先挑出相关原文，再请求千问讲解。模型密钥留在服务端，生成失败时仍能返回找到的资料。' },
  stream: { at: ['服务端', '浏览器'], why: '提问只需提交一次，后续主要是服务端持续发回文字。SSE 可以在同一个响应里传递多次增量。' },
  transport: { at: ['服务端', '浏览器'], why: '服务端和浏览器共用消息协议。服务端写入事件，浏览器用 useChat 维护内容、状态和引用。' },
}

export type Story = 'article' | 'answer'
type Step = { at: Environment; title: string; id: Tech['id']; note: string; label: string }
export const journeys: Record<Story, Step[]> = {
  article: [
    { at: '构建时', title: '写文章', id: 'components', label: '把按钮写进文章', note: '改个标题和一句正文，或直接换稿。看看 <Counters /> 在网页里变成了什么。' },
    { at: '构建时', title: '上色', id: 'highlight', label: '给同一段代码上色', note: 'Vite 编译文章时，Shiki 把颜色写进 HTML。关掉高亮，代码本身一字没变。' },
    { at: '构建时', title: '做网页', id: 'hydrate', label: '把文章存成网页', note: 'SidePages 在构建时运行 React，生成 index.html。看看 HTML 里有没有两只猫的赞数。' },
    { at: '构建时', title: '预加载', id: 'assets', label: '让浏览器提前取脚本', note: 'AssetTally 给合适的模块加上预加载提示。关掉它，比较本页脚本何时开始下载。' },
    { at: '浏览器', title: '读正文', id: 'ci', label: '正文到了，交互还没到', note: '网页发布后，读者打开文章就能读到 HTML。把时间停在脚本运行前，试着给两只猫点赞。' },
    { at: '浏览器', title: '能互动', id: 'react', label: '让两只猫动起来', note: 'React 给现有页面接好交互，这一步叫水合。分别点几次赞，再问阿橘为什么数字能分开记。' },
  ],
  answer: [
    { at: '浏览器', title: '提问', id: 'transport', label: '同一篇文章，阿橘也能查', note: '发布时，parse5 已从网页提取章节。点「阿橘的资料」看看，哪些内容留下了？' },
    { at: '服务端', title: '找原文', id: 'bm25', label: '从章节里找依据', note: '问题发到 /api/chat，Hono 接收请求，BM25 查找相关段落。换个问题，看看选中的章节怎么变。' },
    { at: '服务端', title: '带资料', id: 'bm25', label: '把问题和原文放在一起', note: '服务端把匹配的原文放进上下文。移除摘录，对比回答能不能说明本站的具体写法。' },
    { at: '服务端', title: '写回答', id: 'qwen', label: '根据原文组织回答', note: '需要讲解时，服务端通过 AI SDK 调用千问。试试模型不可用时，阿橘还能提供什么。' },
    { at: '服务端', title: '逐段发', id: 'stream', label: '边生成，边收到', note: '同一次请求中，服务端通过 SSE 逐段发送文字。暂停后单步接收，观察气泡里新增的部分。' },
    { at: '浏览器', title: '看回复', id: 'transport', label: '从回答回到原文', note: 'AI SDK 解析事件，useChat 更新消息，React 显示回答。点「读原文」回到引用的章节。' },
  ],
}
