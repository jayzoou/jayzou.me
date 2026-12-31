import { jsChapters } from '../../shared/ai/chapters.ts'
import { normalizeRoute } from '../lib/pageRoutes.ts'
import { coach, projectPath } from './projects.ts'

export const seriesCatalog = {
  'how-ai-works': {
    title: 'AI 答对了，靠的是什么？',
    homeSummary: '小模型拿了满分，我又换了套考题。',
    description: '我训练了几个小模型。要看它们学到了什么，有时得挡住句子里的一个名字，有时得给它们写的代码多加一条测试。',
    searchTerms: ['AI 是怎么工作的？'],
    status: 'completed',
    followUp: { id: 'ai-development', label: '开发实践' },
  },
  'ai-fullstack': {
    title: '用 AI 做全栈开发',
    description: '先把需求写成能验证的操作，再用同一份 Vue 页面和同一组测试，检查 Node.js 和 Python 两套后端。',
    status: 'completed',
  },
  'ai-development': {
    title: '从检索证据到 AI Agent',
    homeSummary: '跟着回答核对资料和工具记录。',
    description: '图书馆问答里的引用、代码分析报告里的数字，能从原文和工具记录里找到依据吗？',
    searchTerms: ['从零开始开发 AI 应用', '从流式对话到 AI Agent'],
    status: 'ongoing',
  },
} as const

export type SeriesId = keyof typeof seriesCatalog

// Stable URL keys double as the dimensions of the article vectors.
export const articleTopics = {
  codex:      { label: 'Codex',     project: 'ai-frontend-workflow' },
  rag:        { label: 'RAG',       project: 'jayzou' },
  agent:      { label: 'AI Agent',     project: 'interview-coach' },
  tools:      { label: '工具调用',  project: 'interview-coach' },
  training:   { label: '模型训练',  project: 'ticket-lab' },
  coding:     { label: 'AI 编程',   project: 'ai-frontend-workflow' },
  fullstack:  { label: '全栈开发', project: 'ai-frontend-workflow' },
  frontend:   { label: '前端开发', project: null },
  streaming:  { label: '流式渲染', project: null },
  inference:  { label: '模型推理', project: null },
  cache:      { label: '浏览器缓存', project: null },
  attention:  { label: '注意力',    project: 'ticket-lab' },
  english:    { label: '英语长句',  project: 'sentence-workbench' },
} as const

export type ArticleTopic = keyof typeof articleTopics
export const topicIds = Object.keys(articleTopics) as ArticleTopic[]

interface SeriesInfo {
  title: string
  homeSummary?: string
  searchTerms?: readonly string[]
  description: string
  status: 'completed' | 'ongoing'
  featured?: boolean
  followUp?: { id: SeriesId; label: string }
}

// Methods can filter articles, but do not contribute to technical similarity.
export const articleMethods = {
  evidence: { label: '核对证据' },
  experiment: { label: '对照实验' },
  principles: { label: '原理解析' },
  practice: { label: '工程实践' },
  project: { label: '项目实战' },
  debugging: { label: '问题排查' },
} as const
export type ArticleMethod = keyof typeof articleMethods
export const methodIds = Object.keys(articleMethods) as ArticleMethod[]

// Curate the map separately from the vocabulary and the article list.
export const topicMap = {
  north: ['codex', 'fullstack', 'agent', 'rag'],
  axes: [['coding', 'tools'], ['inference', 'training']],
  south: ['attention', 'streaming', 'cache', 'english'],
} as const satisfies {
  north: readonly ArticleTopic[]
  axes: readonly (readonly [ArticleTopic, ArticleTopic])[]
  south: readonly ArticleTopic[]
}

export interface Article {
  path: string
  title: string
  description: string
  topics?: Partial<Record<ArticleTopic, 1 | 2 | 3>>
  methods?: Partial<Record<ArticleMethod, 1 | 2 | 3>>
  teaser?: string
  series?: { id: SeriesId; topic: string }
  // Names used by links on the site. Unlike broad search terms, each identifies one article.
  aliases?: readonly string[]
  searchTerms?: readonly string[]
  status: 'published' | 'planned' | 'reserved'
  // Blog publication sequence, independent of chapter, map and featured order.
  publicationOrder?: number
  reason?: string
  headingOffset?: number
  featured?: { order: number; summary: string }
  part?: string
  startAt?: string
  searchTarget?: { term: string; part: string; startAt: string }
}

export interface Category {
  id: string
  path: string
  label: string
  section: 'blog' | 'english' | 'work'
  navigation: boolean
  description: string
  page?: { title: string }
  articles: readonly Article[]
}

// Order here is the display order. Content, navigation and validation share this catalog.
export const categories: readonly Category[] = [
  {
    "id": "ai-basics",
    "path": "/posts/ai-basics",
    "label": "AI 通识",
    "description": "训练用的例子、对话的上文，甚至你提问时的一句猜测，都可能影响模型的回答。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/ai/rethinking-ai-habits",
        "publicationOrder": 26,
        "title": "如果 AI 再聪明十倍，我还会这样用它吗？",
        "topics": { "codex": 3, "coding": 1 },
        "methods": { "principles": 3, "experiment": 2, "practice": 2 },
        "teaser": "补一句要求，八组日期全写对了。连例子一起删掉，也全对了。",
        "description": "让 AI 先给计划、照着示例写、每一步等我确认，哪些习惯值得保留？从两款模型写的文案和代码，到给 Codex 留下的项目约定，看看每一步究竟解决了什么问题。",
        "searchTerms": ["AI 使用技巧", "提示词", "模型升级", "任务拆解", "上下文", "AGENTS.md", "Skill", "一步一步思考", "Qwen"],
        "status": "published"
      },
      {
        "path": "/posts/ai/codex-independent-judgment",
        "publicationOrder": 8,
        "title": "我试着晚一点告诉 Codex 我的猜测",
        "aliases": ["Codex 提问实验"],
        "topics": { "codex": 3 },
        "methods": { "evidence": 2, "experiment": 1 },
        "teaser": "两次都选 B，同一条证据的分量却变了。",
        "description": "「3 天后必须上线」是期限，「我猜 3 天就够了」是估计。我拿六类题试了四种问法，发现答案即使没变，Codex 给同一条证据的权重也可能变。",
        "searchTerms": ["我先说了自己的看法，Codex 的判断会变吗？", "我先说了自己的看法，AI 还会独立判断吗？", "锚定效应", "隐性迎合", "预判", "决策", "AGENTS.md", "独立思考", "证据权重"],
        "status": "published"
      },
      {
        "path": "/posts/ai/talking-to-ai",
        "publicationOrder": 18,
        "title": "跟 AI 说话，有必要这么小心吗？",
        "topics": { "codex": 3 },
        "methods": { "experiment": 2 },
        "featured": { "order": 1, "summary": "同一份成绩单，AI 写出了相反的结论。" },
        "description": "想听 AI 的独立意见，要先删掉那句「我挺喜欢」吗？我试着夸它、批评它，又让它拿同一份数据写两个相反的标题。",
        "searchTerms": ["夸奖", "批评", "你确定吗", "独立判断", "AI 迎合", "反复追问", "偏好", "选稿", "提示词", "Qwen", "ChatGPT"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-ai-learns",
        "publicationOrder": 7,
        "teaser": "练习都拿了满分，换了坐垫，一扇门只认对一半。",
        "series": { "id": "how-ai-works", "topic": "训练" },
        "title": "猫门认的是阿橘，还是坐垫？",
        "aliases": ["猫门"],
        "topics": { "training": 3 },
        "methods": { "experiment": 2, "principles": 3 },
        "description": "我让两扇猫门用同一段程序学认猫，只改了练习册里两只猫的座位。练习题都拿了满分，再考 8 张新图，一扇认对 4 张，另一扇全对。",
        "searchTerms": ["没有人教它规则，它是怎么学会的？", "AI 是怎么学会的", "人工智能", "通识", "入门", "机器学习", "深度学习", "神经网络", "神经元", "激活函数", "权重", "偏置", "损失函数", "梯度下降", "反向传播", "过拟合", "泛化", "自监督学习", "阿橘"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-attention-works",
        "publicationOrder": 6,
        "teaser": "我把「它」删了，模型还是 16 题全对。",
        "series": { "id": "how-ai-works", "topic": "注意力" },
        "title": "「鱼」在两层注意力里绕了个弯",
        "topics": { "attention": 3, "inference": 2, "training": 1 },
        "methods": { "experiment": 1, "principles": 3 },
        "description": "「还活着」从「鱼」那里取信息时，我偷偷把「鱼」传出的值换成了「虾」的。第一层里「鱼」分到的注意力没变，下一层填出的答案却成了「虾」。",
        "searchTerms": ["两层注意力，怎样从一句话里找出「鱼」？", "一句话进入 AI 之后，发生了什么？", "通识", "入门", "人工智能", "大语言模型", "AI 读到「它」，知道说的是谁吗？", "分词", "token", "嵌入", "向量", "生成", "Transformer", "注意力机制", "自注意力", "因果掩码", "上下文", "代词指代", "QKV", "Query", "Key", "Value", "Softmax", "阿橘"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-ai-follows-instructions",
        "publicationOrder": 5,
        "series": { "id": "how-ai-works", "topic": "编程" },
        "title": "AI 写完代码，谁来运行和改错？",
        "topics": { "coding": 3, "tools": 2, "training": 1 },
        "methods": { "principles": 3 },
        "teaser": "四项测试都过了，第五张小票才验出差别。",
        "description": "模型写出试算请求，软件算好运费，把小票送回来。免运费门槛写成 10 元还是 20 元，原来的四项测试都能通过，得再挑一笔订单来验。",
        "searchTerms": ["AI 是怎么学会写代码，甚至自己干活的？", "通识", "人工智能", "大语言模型", "AI 是怎么学会听指令的？", "代码生成", "写程序", "工具调用", "智能体", "Agent", "测试", "指令微调", "监督微调", "指令遵循", "后训练", "预训练", "偏好学习", "直接偏好优化", "人类反馈", "SFT", "RLHF", "DPO", "InstructGPT"],
        "status": "published"
      }
    ]
  },
  {
    "id": "ai",
    "path": "/posts/ai",
    "label": "AI 应用开发",
    "description": "从阿橘的站内检索到和 Codex 一起验收页面，看看一次回答、一处改动是怎么验证的。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/ai/growing-with-ai",
        "publicationOrder": 17,
        "title": "AI 一直在进步，我怎么知道自己也在进步？",
        "aliases": ["成长"],
        "topics": { "coding": 3 },
        "methods": { "practice": 3 },
        "teaser": "把今天的 AI 交给半年前的我，他会不会也能做成？",
        "description": "从一次页面卡顿和几轮改稿说起。用 AI 做开发，哪些活儿可以早点交给它？哪些地方值得自己停下来想一想？下个月只有几个晚上，我想学什么？",
        "searchTerms": ["AI 辅助开发", "开发者成长", "学习方向", "提示词", "前端开发"],
        "status": "published"
      },
      {
        "path": "/posts/ai/context-first-text",
        "publicationOrder": 16,
        "title": "上下文越长，第一段回答就来得越晚吗？",
        "aliases": ["首段"],
        "topics": { "inference": 3, "attention": 1 },
        "methods": { "experiment": 3 },
        "teaser": "保留前面 144 行，只换最后的数字，重新量一次。",
        "searchTerms": ["首段延迟", "首字节", "首字延迟", "前缀缓存", "长上下文", "TTFT", "KV Cache", "前缀复用", "预填充"],
        "description": "把短请求和长请求分别重发，再换掉末尾的数字。对照 42 次本机请求的首段时间与缓存用量，看哪些等待能省下来。",
        "status": "published"
      },
      {
        "path": "/posts/ai/ai-fullstack-workflow",
        "publicationOrder": 15,
        "title": "从传统前端开发到 AI 全栈开发，2026 年我的开发工作流",
        "aliases": ["全栈"],
        "series": { "id": "ai-fullstack", "topic": "工作流" },
        "topics": { "coding": 3, "fullstack": 3, "codex": 2 },
        "methods": { "practice": 3 },
        "teaser": "从需求澄清到上线，逐步决定把什么交给 Codex，自己核对什么。",
        "description": "传统前端团队怎样把 Codex、MCP 和 Skill 用在评审、设计稿还原、编码、联调、提测和上线中，以及怎样开始接手后端。",
        "searchTerms": ["AI 全栈开发", "验收", "工程实践", "AI 工作流", "MCP", "Skills", "设计稿还原", "从传统前端开发到 AI 全栈开发，我会怎样重新设计自己的开发流程"],
        "status": "published"
      },
      {
        "path": "/posts/ai/codex-order-lab",
        "publicationOrder": 14,
        "title": "我用 Codex 做了一个订单系统，怎样验证两套后端？",
        "aliases": ["订单"],
        "series": { "id": "ai-fullstack", "topic": "订单实操" },
        "topics": { "coding": 3, "fullstack": 3, "codex": 2, "frontend": 1 },
        "methods": { "project": 3 },
        "teaser": "先查待付款，再查已付款。旧请求最后返回，页面该听谁的？",
        "description": "同一份 Vue 页面接入 Node.js 和 Python，共用 PostgreSQL。对照两套后端的账号隔离和并发取消测试，在页面上亲手改变两次请求的返回顺序。",
        "searchTerms": ["用 Codex 从零完成一个全栈项目，从 Vue 到 Node.js、Python 和 PostgreSQL", "验收", "全栈实操", "订单管理", "Fastify", "FastAPI", "Playwright", "PostgreSQL", "接口联调", "并发更新"],
        "status": "published"
      },
      {
        "path": "/posts/ai/research-agent-or-tools",
        "publicationOrder": 13,
        "title": "通用 Agent 能用同一套工具，还要自己做调研台吗？",
        "aliases": ["调研台"],
        "topics": { "agent": 3, "tools": 1 },
        "methods": { "practice": 3 },
        "teaser": "读完第一页就退出，谁记得第二页还没获准读取？",
        "searchTerms": ["调研台", "调研 Agent", "研究 Agent", "仓库盘点", "部分报告", "中断恢复", "Pi"],
        "description": "通用 Agent 和自写调研台读了相同的仓库和网页。再单独让调研台中途退出，检查重启后能否接着查、哪些操作还要等人批准。",
        "status": "published"
      },
      {
        "path": "/posts/ai/full-context-or-retrieval",
        "publicationOrder": 12,
        "title": "资料能全部放进上下文，还需要检索吗？",
        "aliases": ["检索对照"],
        "topics": { "rag": 3, "inference": 1 },
        "methods": { "evidence": 2, "experiment": 2 },
        "teaser": "两份文件都找到了，为什么还能把 100% 答成 10%？",
        "searchTerms": ["全文问答", "检索对照", "长上下文", "多跳检索", "证据核对"],
        "description": "同一道采样率问题，分别发全文、取前五段、先核对再补查。从一条错误引用追到条件用错，再看改变提示和输出上限各解决了什么。",
        "status": "published"
      },
      {
        "path": "/posts/ai/rag-knowledge-base",
        "publicationOrder": 2,
        "series": { "id": "ai-development", "topic": "RAG" },
        "title": "RAG · 检索增强生成",
        "topics": { "rag": 3 },
        "methods": { "evidence": 2, "project": 3 },
        "teaser": "周日的关门时间答对了，引用却指向周六。",
        "searchTerms": ["大模型", "LLM", "RAG 文章"],
        "description": "把图书馆指南切成片段，检索周日的开放时间。保留正确答案，只换资料的编号方式，看看点开的那条引用还能不能证明周日几点关门。",
        "status": "published"
      },
      {
        "path": "/posts/ai/agent-loop-guardrails-mcp",
        "publicationOrder": 3,
        "series": { "id": "ai-development", "topic": "Agent" },
        "title": "手写 AI Agent：工具循环、运行护栏与 MCP 实战",
        "topics": { "agent": 3, "tools": 2 },
        "methods": { "evidence": 1, "project": 3 },
        "featured": { "order": 3, "summary": "工具列出 50 个文件，初稿却写了 54 个。" },
        "description": "工具只列出了部分文件，Agent 还能继续查吗？对照分析组件仓库时的调用记录，查清步数和预算限制了哪些操作，再核实报告里的数字。",
        "status": "published"
      },
      {
        "path": "/posts/ai/aju-article-lookup",
        "publicationOrder": 10,
        "title": "换个语序，阿橘就多调了一次模型",
        "aliases": ["阿橘", "语序实验", "AI 助手", "站内助手", "本站与阿橘"],
        "topics": { "rag": 3 },
        "methods": { "evidence": 1, "experiment": 1, "debugging": 3 },
        "teaser": "找到同一段原文，为什么多发了一次请求？",
        "description": "我把关键词挪到句首，阿橘找到了同一节原文，却多发了一次生成请求。写完这篇排查记录，原先能搜到的答案又被它挤到了第二名。",
        "searchTerms": ["站内检索", "站内搜索", "大模型", "LLM", "模型调用", "找文章", "路由", "生成请求"],
        "status": "published"
      },
      {
        "path": "/posts/ai/codex-animation-check",
        "publicationOrder": 9,
        "featured": { "order": 2, "summary": "截图都是 320\u00a0px，动画中途却宽了 2\u00a0px。" },
        "title": "我和 Codex 追查消失的 2 px",
        "aliases": ["验收", "话题空间", "2 px", "AI 协作与验收"],
        "topics": { "coding": 3, "codex": 2, "frontend": 2 },
        "methods": { "experiment": 1, "debugging": 3 },
        "description": "手机上点一下「模型训练」，页面一度宽了 2 px。把光环的缩放和旋转分开测，只减小角度，页面反而又宽了 1 px。",
        "searchTerms": ["WebKit", "动画", "横向溢出", "横向滚动", "逐帧检查", "回归测试", "scrollWidth"],
        "status": "published"
      }
    ]
  },
  {
    "id": "frontend",
    "path": "/posts/frontend",
    "label": "前端开发",
    "description": "对照浏览器和服务器的记录，排查页面上看到的现象。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/frontend/streaming-lag",
        "publicationOrder": 25,
        "title": "模型已经把文字发来了，为什么聊天框还在卡？",
        "topics": { "frontend": 3, "streaming": 3 },
        "methods": { "debugging": 3, "experiment": 3, "practice": 2 },
        "teaser": "先让回答停在第 50 段。没收到新文字，打字时怎么还在解析 Markdown？",
        "description": "固定流式回复的内容和分片节奏，记录收到正文、React 提交与帧回调，再用暂停输出的对照找出打字时多做的工作。",
        "searchTerms": ["流式性能", "流式渲染", "Markdown 解析", "SSE", "React.memo", "聊天卡顿", "分片合并"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/promise-pool",
        "publicationOrder": 24,
        "title": "同时发出 100 个请求，怎样保证最多只有 3 个在执行？",
        "topics": { "frontend": 3 },
        "methods": { "principles": 3, "experiment": 3, "practice": 3 },
        "teaser": "计数器明明没超过 3，为什么还有 6 份任务在运行？",
        "description": "用一百张照片手写并发池，观察启动顺序、失败重试和取消。再让 Promise.race 超时，核对名额和实际运行的任务。",
        "searchTerms": ["Promise.all", "Promise.allSettled", "并发池", "并发控制", "重试", "AbortController", "限流", "Promise.race", "429"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/old-page-release",
        "publicationOrder": 23,
        "title": "新版本已经上线，为什么旧页面突然打不开了？",
        "topics": { "frontend": 3, "cache": 2 },
        "methods": { "debugging": 3, "experiment": 3, "practice": 3 },
        "teaser": "新开一页能用，昨天的标签页却在第一次点开预览时报错。",
        "description": "在旧标签页里跨一次发布，比较删除旧脚本、保留旧脚本和重开页面。沿着动态导入、HTTP 缓存与版本号追查失败，并保住没发送的草稿。",
        "searchTerms": ["动态导入失败", "ChunkLoadError", "vite:preloadError", "CDN 缓存", "资源哈希", "旧版本", "灰度发布", "回滚"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/lazy-download",
        "publicationOrder": 22,
        "title": "我让博客少下载了 27 KB，点开一个按钮后，只剩 39 B",
        "topics": { "frontend": 3 },
        "methods": { "principles": 3, "experiment": 3, "practice": 2 },
        "teaser": "首访少传的那份脚本，在点开「AI 点拨」时回来了。",
        "description": "核对简明 JavaScript 页两次构建的 HTTP/2 请求，看看动态导入把哪些字节移到了点击之后。再用当前浏览器加载一份账单。",
        "searchTerms": ["代码分割", "按需加载", "Tree Shaking", "modulepreload", "Vite", "动态导入", "AssetTally", "Resource Timing"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/react-deferred-list",
        "publicationOrder": 21,
        "title": "React 怎样让输入框先响应，再慢慢更新列表？",
        "topics": { "frontend": 3 },
        "methods": { "principles": 3, "experiment": 3, "practice": 2 },
        "teaser": "输入框里已经是 re，列表还在显示 r。让定时器来读一次，看看 React 在哪儿停得下来。",
        "description": "给一万条笔记加上搜索框，记录回显和列表的提交顺序。对照 useDeferredValue、useTransition、memo 和防抖，再试试虚拟列表与 Web Worker 各自能省下什么。",
        "searchTerms": ["React 调度", "并发渲染", "Fiber", "受控输入", "useDeferredValue", "useTransition", "startTransition", "useMemo", "memo", "虚拟列表", "防抖"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/button-response",
        "publicationOrder": 20,
        "title": "按钮已经出现在屏幕上了，为什么点了还要等？",
        "topics": { "frontend": 3 },
        "methods": { "principles": 3, "experiment": 3, "debugging": 3 },
        "teaser": "三份菜单都晚了约 160 毫秒。有一份，浏览器给 click 记的总时长只有 16 毫秒。",
        "description": "点一下筛选，对照事件处理、菜单展开和下一帧的时间。用 Event Timing 拆开输入延迟、处理耗时和呈现延迟，看看 INP 能解释哪些卡顿。",
        "searchTerms": ["INP", "Interaction to Next Paint", "Event Timing", "PerformanceObserver", "交互延迟", "输入延迟", "呈现延迟", "主线程", "Hydration", "水合", "DevTools"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/await-main-thread",
        "publicationOrder": 19,
        "title": "我已经写了 await，为什么页面还是卡住了？",
        "topics": { "frontend": 3 },
        "methods": { "principles": 3, "experiment": 3, "practice": 1 },
        "teaser": "同样等了 11 次，一个定时器读到第 1 批，另一次却读到第 12 批。",
        "description": "处理 12 批照片，每批之间都用 await。只改谁来完成 Promise，看看定时器和帧回调读到了哪一批。再调整时间分片，把像素计算交给 Web Worker。",
        "searchTerms": ["async", "任务调度", "Promise", "微任务", "微任务饥饿", "主线程", "长任务", "时间分片", "scheduler.yield", "requestAnimationFrame", "Web Worker", "setTimeout", "queueMicrotask"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/streaming-markdown",
        "publicationOrder": 11,
        "title": "聊天里的星号，为什么过一会儿才变成粗体？",
        "teaser": "后面一个链接地址，能改变上一段已经显示出来的文字。",
        "aliases": ["星号"],
        "topics": { "streaming": 3, "frontend": 2 },
        "methods": { "experiment": 3, "principles": 2 },
        "description": "把一句话从粗体中间切开，比较分段解析和整条更新。再用引用式链接检查按空行缓存为什么会漏掉变化。",
        "searchTerms": ["流式 Markdown", "分块渲染", "react-markdown"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/cache",
        "publicationOrder": 4,
        "title": "浏览器缓存省掉了哪一步？",
        "topics": { "cache": 3, "frontend": 2 },
        "methods": { "experiment": 2, "principles": 3 },
        "teaser": "服务器记了 304，页面里的 fetch 却读到 200。",
        "description": "服务器日志里是 304，页面的 fetch 却读到 200。我在 Chrome 里做了三组对照，分别记录请求有没有发出去、响应正文从哪里来。",
        "searchTerms": ["浏览器缓存，究竟省掉了哪一步？"],
        "status": "published"
      }
    ]
  },
  {
    id: 'english/grammar',
    path: '/posts/english/grammar',
    label: '英语语法',
    description: '从词与词的修饰关系出发，读懂简单句、三大从句和从句简化，再看时态与语态怎样改变说法。',
    section: 'english',
    navigation: false,
    articles: [{
      path: '/posts/english/grammar',
      publicationOrder: 1,
      title: '把英语长句拆开读，再合起来写',
      methods: { practice: 3 },
      topics: { english: 3 },
      teaser: '睡在沙发上的猫吃了我的鱼，吃了我的鱼的猫正在沙发上睡觉。',
      description: '阿橘吃了我的鱼，正在沙发上睡觉。哪件事用来认猫，哪件事写进主干？从修饰关系和简单句读懂三大从句、非谓语、时态与语态，再动手给朋友写一条乘车提醒。',
      searchTerms: ['英语学习', '英语长句怎么拆，又怎么写？', '英语语法的逻辑', '英语语法的底层逻辑', '五种句型', '名词性从句', '定语从句', '状语从句', '从句简化', '非谓语动词', '时态', '被动语态'],
      status: 'published',
    }],
  }
]

// Works share the reader and the assistant, but never enter the blog feed.
export const works: readonly Category[] = [
  {
    id: 'ticket-lab', label: '找电影票', section: 'work', navigation: false,
    path: '/projects/#project-ticket-lab',
    description: '挡住第一次交换，观察只练过短题的模型还能不能找到电影票。',
    articles: [
      {
        "path": "/posts/ai/why-ai-is-smart",
        "title": "语言模型靠预测下文，怎么还能推理？",
        "description": "预测下一个词块，有时从前文找个名字就够了。换成找电影票，我只给最后一个柜号打分，再用四步交换题检验小模型有没有用上第一步的信息。",
        "searchTerms": ["AI 为什么这么聪明？", "AI 是怎么学会的", "人工智能", "通识", "入门", "机器学习", "深度学习", "神经网络", "大语言模型", "LLM", "Transformer", "注意力", "预测下一个字", "泛化", "幻觉", "Othello-GPT"],
        "part": "换柜实验",
        "startAt": "heading-6",
        "status": "published"
      }
    ],
  },
  {
    id: coach.id, label: coach.title, section: 'work', navigation: false,
    path: projectPath(coach.id),
    description: '回复到底存下了吗？手写对话断流，半句话留在屏幕上，没进历史。换到面试教练，写入成功后丢了回执，刷新还能读回来。',
    articles: [
      {
        "path": "/posts/ai/llm-sse-streaming-chat",
        "title": "徒手实现 LLM 流式对话",
        "description": "一个汉字可能分两批到达，一批字节也可能装着好几条 SSE 事件。用原生 JavaScript 拼出回复，断流时让半句话留在屏幕上，不带进下一轮对话。",
        "searchTerms": ["断线", "会话恢复", "网络中断", "流式回复"],
        "part": "断流与恢复",
        "startAt": "stream-broken",
        "status": "published"
      },
      {
        "path": "/posts/ai/llm-sse-to-ai-sdk",
        "title": "给面试教练接入 Vercel AI SDK",
        "description": "模型和页面都用 SSE，为什么 useChat 读不懂原样转发的回复？从消息转换讲到查题、评分，再用两个标签页试一次并发保存。",
        "searchTerms": ["从手写 SSE 到 Vercel AI SDK，面试教练改了什么？", "从徒手 SSE 到 Vercel AI SDK：LLM 工程化之路", "断线", "会话恢复", "保存失败", "回执丢失"],
        "part": "会话与回执",
        "startAt": "sdk-confirm",
        "searchTarget": { "term": "评分", "part": "评分案例", "startAt": "coach-score" },
        "status": "published"
      }
    ],
  },
  {
    id: 'react-workshop', label: '会 Vue，怎么写 React？', section: 'work', navigation: false,
    path: '/projects/#project-react-workshop',
    description: '改一行代码，修好对话框里丢字的回复，再切换会话检查草稿。',
    articles: [
      {
        "path": "/posts/frontend/react-for-vue",
        "title": "会 Vue，怎么写 React？",
        "description": "在客服对话框里把 v-model 换成受控输入，试试切换会话后怎样留住各自的草稿。再对照 Vue 的 watch，分清哪些代码需要写进 React 的 Effect。",
        "part": "动手写 React",
        "startAt": "reply-chunks",
        "status": "published"
      }
    ],
  },
  {
    id: 'click-lab', label: '一次点击后的三个时刻', section: 'work', navigation: false,
    path: '/projects/#project-click-lab',
    description: '给购物车加一罐汽水，放慢更新过程，观察数据、DOM 文字与屏幕画面的变化。',
    articles: [
      {
        "path": "/posts/frontend/click-to-screen",
        "title": "一次点击后的三个时刻",
        "description": "等 Vue 更新完 DOM，代码读到的按钮文字已经是「结算中」，顾客却可能只看见「完成」。即使等过 nextTick，浏览器也未必画过新的一帧。",
        "searchTerms": ["一次点击是怎样变成画面的"],
        "part": "点击回放",
        "status": "published"
      },
      {
        "path": "/posts/vue",
        "title": "Vue 是怎么更新页面的？",
        "description": "Vue 3 的响应式系统记下了小计对数量的依赖。一次点击里连加三罐，组件只排一次队。轮到模板编译出的渲染函数执行时，读到的已经是最后的数量。",
        "searchTerms": ["Vue 的底层逻辑", "computed", "虚拟 DOM", "SSR", "key"],
        "part": "Vue 更新",
        "startAt": "heading-5",
        "status": "published"
      },
      {
        "path": "/posts/frontend/rendering",
        "title": "从 HTML 到像素，浏览器的渲染流程",
        "description": "同样把汽水往右挪 60 像素，改外边距会推走价签，用 transform 却不会。对照两次移动，分清浏览器在布局、绘制和合成时各做了什么。",
        "searchTerms": ["浏览器渲染网页时做了什么？", "浏览器的底层逻辑", "渲染流程", "回流", "重绘", "布局抖动", "defer", "async"],
        "part": "浏览器绘制",
        "startAt": "heading-22",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree",
        "title": "同一棵树，两种遍历顺序",
        "description": "网页里有两处报错。深度优先（DFS）和广度优先（BFS）都在第三步发现了错误，哪一种能保证先找到离根节点最近的那处？",
        "searchTerms": ["遍历一棵树，先看同层还是先看子节点？", "一棵树，应该从哪里开始遍历？"],
        "part": "遍历 DOM",
        "startAt": "heading-3",
        "status": "published"
      }
    ],
  },
  {
    id: 'festival', label: '六场演出怎么选？', section: 'work', navigation: false,
    path: '/projects/#project-festival',
    description: '在同一张节目单上，先试着多看一场，再按喜好打分，比较两次选出的行程。',
    articles: [
      {
        path: '/posts/algorithm',
        title: '六场演出怎么选？',
        description: '换一张票多看一场，退回上一步再试，最后改动民谣的分数。用同一张节目单比较贪心、回溯和动态规划。',
        part: '选演出', status: 'published',
      }
    ],
  },
  {
    id: 'jayzou', label: '本站幕后', section: 'work', navigation: false,
    path: '/inside/',
    description: '对照相册的点赞回调和目录的二分查找，动手试试本站的实现。',
    articles: [
      {
        "path": "/posts/js_core",
        "title": "简明 JavaScript",
        "description": "用两只猫的相册认识 JavaScript 的对象、函数和闭包。点赞时发给服务器的是阿橘的编号，等回复到了，回调读到的「当前这只猫」却可能已经换成了芝麻。",
        "searchTerms": ["JS 核心", "简明JavaScript", "JavaScript 的底层逻辑", "点赞", ...jsChapters.map(chapter => chapter.title)],
        "part": "点赞与闭包",
        "startAt": "heading-23",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/binary_search",
        "title": "二分查找",
        "description": "好几件商品都卖 200 元，找到其中一件还不够。价格排好序后，找第一件不低于 100 元的，再找第一件超过 200 元的，就能圈出整个区间。",
        "part": "查找边界",
        "status": "published"
      },
      {
        "path": "/posts/js_core/execution_context",
        "title": "执行上下文",
        "description": "执行上下文与调用栈",
        "status": "reserved",
        "reason": "执行上下文已融入单页教程，保留历史空白 URL"
      },
      {
        "path": "/posts/js_core/event_loop copy",
        "title": "事件循环副本",
        "description": "事件循环的历史空白副本",
        "status": "reserved",
        "reason": "历史空白副本：保留此前静态构建生成的 URL"
      }
    ],
  },
]

export function catalogSearchData(article: Article, category: Category) {
  const series = article.series && getSeries(article.series.id)
  const fields = [category.label, ...(article.searchTerms ?? []),
    series?.title, ...(series?.searchTerms ?? []), article.series?.topic,
    article.featured?.summary, article.teaser,
    ...methodIds.filter(id => article.methods?.[id]).map(id => articleMethods[id].label),
    ...topicIds.filter(id => article.topics?.[id]).map(id => articleTopics[id].label)]
  return {
    fields: fields.filter((field): field is string => !!field),
    work: category.section === 'work',
    publicationOrder: article.publicationOrder,
    part: article.part,
    startAt: article.startAt,
    searchTarget: article.searchTarget,
  }
}

export function readingLink(item: Article) {
  return item.path + '/' + (item.startAt ? '#' + item.startAt : '')
}

export const readingGroups = [...categories, ...works]
export const readingPages = readingGroups.flatMap(group => group.articles)

export const sections = [
  { id: 'blog', label: '技术文章', defaultCategory: 'ai-basics' },
  { id: 'english', label: '英语语法', defaultCategory: 'english/grammar' },
] as const

export const articles = categories.flatMap(category => category.articles)

export function publishedRows(category: Category) {
  return category.articles.filter(article => article.status === 'published').map(article => ({ article, category }))
}

export const latestArticles = categories.flatMap(publishedRows)
  .sort((a, b) => (b.article.publicationOrder ?? 0) - (a.article.publicationOrder ?? 0))

// Chapter numbers follow the published order in the catalog, even in filtered lists.
const chaptersBySeries = new Map<SeriesId, Article[]>()
for (const article of articles) {
  if (article.status !== 'published' || !article.series) continue
  const members = chaptersBySeries.get(article.series.id) ?? []
  members.push(article)
  chaptersBySeries.set(article.series.id, members)
}

export function getSeries(id: SeriesId) {
  const info: SeriesInfo = seriesCatalog[id]
  const members: readonly Article[] = chaptersBySeries.get(id) ?? []
  return { ...info, id, members, countLabel: (info.status === 'completed' ? '全' : '已更新') + ' ' + members.length + ' 篇' }
}

export function startsFeaturedSeries(article: Article) {
  const series = article.series && getSeries(article.series.id)
  return series?.featured && series.members[0] === article
}

export function featuredOrder(article: Article) {
  return startsFeaturedSeries(article) ? undefined : article.featured?.order
}

const articleByPath = new Map(readingGroups.flatMap(category => category.articles
  .map(article => [normalizeRoute(article.path), { article, category }] as const)))

export function getArticleEntry(pathname: string) {
  return articleByPath.get(normalizeRoute(pathname))
}

export function getArticle(pathname: string): Article | undefined {
  return getArticleEntry(pathname)?.article
}

export function getCategory(id: string): Category {
  const category = categories.find(item => item.id === id)
  if (!category) throw new Error(`Unknown content category: ${id}`)
  return category
}

export const reservedPages = Object.fromEntries(readingPages
  .filter(article => article.status === 'reserved')
  .map(article => [`pages${article.path}.mdx`, article.reason || ''])
)

export const siteMetadata = { name: 'Jay Zou', url: 'https://jayzou.me', description: 'AI 实践、个人心得与交互作品' }
const standalonePages: Record<string, { title: string; description: string }> = {
  '/activity': { title: '动态时间线 · Jay Zou', description: '按时间浏览 Jay Zou 的文章更新与 GitHub 公开项目动态，包括新仓库、代码推送和版本发布。' },
  '/': { title: 'Jay Zou', description: 'Jay Zou 的 AI 使用心得、模型实验和开发实践。读精选文章，体验交互作品，或问阿橘。' },
  '/posts': { title: '全部文章 · Jay Zou', description: '从 Codex、RAG 和 Agent 探索 Jay Zou 的 AI 实践，看看我怎样做对照实验、核对证据。也可以按系列、分类或关键词查找文章。' },
  '/ask': { title: '问阿橘 · Jay Zou', description: '向 Jay 的数字助手阿橘提问，找文章、规划学习路线，或了解这个网站的实现。' },
  '/inside': { title: '这个博客是怎么做的？ · 本站幕后 · Jay Zou', description: '从技术全景看 MDX、React、SidePages 和 AssetTally 如何协作。跟着一篇文章从原稿走到网页，再看阿橘怎样检索原文、用千问讲解并流式回答。附 96 个问题和对应源码。' },
  '/projects': { title: '项目 · Jay Zou', description: 'Jay Zou 的 AI 应用与前端工程作品。模拟面试教练断线后的会话恢复，回放阿橘的站内检索，对照 SidePages 迁移前后的实测结果。' },
  '/uses': { title: '在用 · Jay Zou', description: '我日常使用的 AI 工具、开发环境、开源项目和软件，以及 Codex 工作约定与 VS Code 配置。' },
  '/skills': { title: '技能图谱 · Jay Zou', description: '探索 Jay Zou 的前端、后端、AI 与算法实践，动手做实验，查看项目和本站实现。' },
}

export function getPageMetadata(pathname: string) {
  const route = normalizeRoute(pathname)
  const canonical = new URL(route === '/' ? '/' : `${route}/`, siteMetadata.url).href
  const article = getArticle(pathname)
  if (article) return { title: `${article.title} · ${siteMetadata.name}`, description: article.description, noindex: article.status !== 'published', canonical }
  const category = categories.find(item => normalizeRoute(item.path) === normalizeRoute(pathname))
  if (category) return {
    title: `${category.page?.title ?? category.label} · ${siteMetadata.name}`,
    description: category.description,
    noindex: false, canonical,
  }
  const page = standalonePages[normalizeRoute(pathname)] || standalonePages['/']
  return { ...page, noindex: false, canonical }
}
